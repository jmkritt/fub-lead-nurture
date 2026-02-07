# Follow Up Boss API Reference

## Authentication

```
Base URL: https://api.followupboss.com/v1
Auth: Basic auth with API key as username, blank password
```

Get your API key: FUB Admin → API

```bash
# Example request
curl -u "YOUR_API_KEY:" https://api.followupboss.com/v1/people
```

## Rate Limits

- 200 requests per minute per API key
- Paginate large responses (use `limit` and `offset`)

## Key Endpoints

### Stages

```
GET /stages
```

Returns all stages in your account.

Response:
```json
{
  "stages": [
    { "id": 1, "name": "New Lead" },
    { "id": 5, "name": "Probate Nurture" }
  ]
}
```

### People (Contacts)

```
GET /people?stage={stageId}&limit=100&offset=0
```

Query contacts by stage.

Parameters:
- `stage` — Stage ID to filter by
- `limit` — Results per page (max 100)
- `offset` — Pagination offset

Response:
```json
{
  "people": [
    {
      "id": 12345,
      "firstName": "John",
      "lastName": "Smith",
      "stage": "Probate Nurture",
      "lastActivity": "2026-01-15T10:30:00Z"
    }
  ]
}
```

### Tasks

**Get pending tasks for a person:**
```
GET /tasks?personId={id}&status=pending
```

**Create a task:**
```
POST /tasks
```

Body:
```json
{
  "personId": 12345,
  "name": "Follow Up",
  "dueDate": "2026-02-07",
  "assignedTo": 1
}
```

Task types: `Follow Up`, `Call`, `Email`, `Text`, `Meeting`, `Other`

### Users

```
GET /users
```

Get all users in your account (for `assignedTo` values).

## Error Handling

- `401` — Invalid API key
- `403` — Account expired or insufficient permissions
- `404` — Resource not found
- `429` — Rate limited (slow down!)

## Full Documentation

https://docs.followupboss.com/reference
