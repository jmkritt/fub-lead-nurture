#!/usr/bin/env node
/**
 * FUB Lead Nurture Check
 * 
 * Finds contacts in nurture stages with no pending follow-up tasks.
 * Optionally creates follow-up tasks for orphaned leads.
 * 
 * Usage:
 *   node fub-nurture-check.js --stage "Probate Nurture" --dry-run
 *   node fub-nurture-check.js --stage "Probate Nurture" --create-tasks
 *   node fub-nurture-check.js --all-nurture --dry-run
 * 
 * Requires: FUB_API_KEY environment variable
 */

const https = require('https');

// Configuration from environment
const API_KEY = process.env.FUB_API_KEY;
const BASE_URL = 'api.followupboss.com';

if (!API_KEY) {
  console.error('Error: FUB_API_KEY environment variable not set');
  console.error('Set it in ~/.openclaw/.env');
  process.exit(1);
}

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    stage: null,
    allNurture: false,
    dryRun: false,
    createTasks: false,
    assignee: null,
    due: 'today',
    taskType: 'Follow Up'
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--stage':
        config.stage = args[++i];
        break;
      case '--all-nurture':
        config.allNurture = true;
        break;
      case '--dry-run':
        config.dryRun = true;
        break;
      case '--create-tasks':
        config.createTasks = true;
        break;
      case '--assignee':
        config.assignee = parseInt(args[++i]);
        break;
      case '--due':
        config.due = args[++i];
        break;
      case '--task-type':
        config.taskType = args[++i];
        break;
      case '--help':
        console.log(`
FUB Lead Nurture Check

Usage:
  node fub-nurture-check.js --stage "Stage Name" [options]

Options:
  --stage <name>      Stage to check (required unless --all-nurture)
  --all-nurture       Check all stages containing "Nurture"
  --dry-run           Report only, don't create tasks
  --create-tasks      Create follow-up tasks for gaps
  --assignee <id>     User ID to assign tasks (default: API key owner)
  --due <when>        Due date: today, tomorrow, +3d (default: today)
  --task-type <type>  Task type: Follow Up, Call, Email (default: Follow Up)
  --help              Show this help
`);
        process.exit(0);
    }
  }

  if (!config.stage && !config.allNurture) {
    console.error('Error: --stage or --all-nurture required');
    process.exit(1);
  }

  return config;
}

// Make API request
function apiRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(`${API_KEY}:`).toString('base64');
    
    const options = {
      hostname: BASE_URL,
      port: 443,
      path: `/v1${path}`,
      method: method,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (res.statusCode >= 400) {
            reject(new Error(`API Error ${res.statusCode}: ${JSON.stringify(json)}`));
          } else {
            resolve(json);
          }
        } catch (e) {
          reject(new Error(`Parse error: ${data}`));
        }
      });
    });

    req.on('error', reject);
    
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

// Get all stages
async function getStages() {
  const response = await apiRequest('GET', '/stages');
  return response.stages || [];
}

// Get contacts in a stage
async function getContactsInStage(stageId, stageName) {
  const contacts = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const response = await apiRequest('GET', `/people?stage=${stageId}&limit=${limit}&offset=${offset}`);
    const people = response.people || [];
    
    if (people.length === 0) break;
    
    contacts.push(...people);
    offset += limit;
    
    // Safety limit
    if (offset > 1000) break;
  }

  return contacts;
}

// Get pending tasks for a person
async function getPendingTasks(personId) {
  const response = await apiRequest('GET', `/tasks?personId=${personId}&status=pending`);
  return response.tasks || [];
}

// Create a task
async function createTask(personId, config) {
  const dueDate = calculateDueDate(config.due);
  
  const task = {
    personId: personId,
    name: config.taskType,
    dueDate: dueDate,
    assignedTo: config.assignee || undefined
  };

  return await apiRequest('POST', '/tasks', task);
}

// Calculate due date
function calculateDueDate(due) {
  const now = new Date();
  
  if (due === 'today') {
    return now.toISOString().split('T')[0];
  } else if (due === 'tomorrow') {
    now.setDate(now.getDate() + 1);
    return now.toISOString().split('T')[0];
  } else if (due.startsWith('+')) {
    const days = parseInt(due.slice(1));
    now.setDate(now.getDate() + days);
    return now.toISOString().split('T')[0];
  }
  
  return due; // Assume it's already a date string
}

// Calculate days since last activity
function daysSinceActivity(contact) {
  const lastActivity = contact.lastActivity || contact.updated || contact.created;
  if (!lastActivity) return null;
  
  const activityDate = new Date(lastActivity);
  const now = new Date();
  const diffMs = now - activityDate;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

// Main function
async function main() {
  const config = parseArgs();
  
  console.log('=== FUB Lead Nurture Check ===');
  console.log('Time:', new Date().toISOString());
  
  // Get all stages
  const stages = await getStages();
  
  // Determine which stages to check
  let stagesToCheck = [];
  
  if (config.allNurture) {
    stagesToCheck = stages.filter(s => 
      s.name.toLowerCase().includes('nurture')
    );
    console.log(`\nChecking ${stagesToCheck.length} nurture stages`);
  } else {
    const stage = stages.find(s => 
      s.name.toLowerCase() === config.stage.toLowerCase()
    );
    if (!stage) {
      console.error(`Error: Stage "${config.stage}" not found`);
      console.log('Available stages:', stages.map(s => s.name).join(', '));
      process.exit(1);
    }
    stagesToCheck = [stage];
  }

  let totalOrphaned = 0;
  let totalTasks = 0;

  for (const stage of stagesToCheck) {
    console.log(`\n--- Stage: ${stage.name} ---`);
    
    // Get contacts in this stage
    const contacts = await getContactsInStage(stage.id, stage.name);
    console.log(`Found: ${contacts.length} contacts`);
    
    if (contacts.length === 0) continue;

    // Check each contact for pending tasks
    const orphaned = [];
    
    for (const contact of contacts) {
      const tasks = await getPendingTasks(contact.id);
      
      if (tasks.length === 0) {
        const daysSince = daysSinceActivity(contact);
        orphaned.push({
          id: contact.id,
          name: `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown',
          daysSince: daysSince
        });
      }
      
      // Small delay to avoid rate limiting
      await new Promise(r => setTimeout(r, 100));
    }

    if (orphaned.length === 0) {
      console.log('✓ All contacts have pending tasks');
      continue;
    }

    console.log(`\nContacts missing follow-up (${orphaned.length}):`);
    orphaned.forEach(c => {
      const activity = c.daysSince !== null ? `${c.daysSince} days ago` : 'unknown';
      console.log(`  • ${c.name} (id: ${c.id}) - last activity: ${activity}`);
    });

    totalOrphaned += orphaned.length;

    // Create tasks if requested
    if (config.createTasks && !config.dryRun) {
      console.log(`\nCreating tasks...`);
      let created = 0;
      
      for (const contact of orphaned) {
        try {
          await createTask(contact.id, config);
          created++;
        } catch (err) {
          console.error(`  Failed for ${contact.name}: ${err.message}`);
        }
        await new Promise(r => setTimeout(r, 100));
      }
      
      console.log(`✓ Created ${created} follow-up tasks`);
      totalTasks += created;
    } else if (config.dryRun) {
      console.log(`\n[DRY RUN] Would create ${orphaned.length} tasks`);
    }
  }

  // Summary
  console.log('\n=== Summary ===');
  console.log(`Total orphaned contacts: ${totalOrphaned}`);
  if (config.createTasks && !config.dryRun) {
    console.log(`Total tasks created: ${totalTasks}`);
  }

  return { orphaned: totalOrphaned, tasksCreated: totalTasks };
}

// Run
if (require.main === module) {
  main()
    .then(result => {
      if (result.orphaned > 0 && !process.argv.includes('--create-tasks')) {
        process.exit(1); // Signal that action needed
      }
    })
    .catch(err => {
      console.error('Error:', err.message);
      process.exit(1);
    });
}

module.exports = { main, apiRequest, getStages, getContactsInStage, getPendingTasks, createTask };
