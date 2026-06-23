## Auth-Gated App Testing Playbook

### Step 1: Create Test User & Session
```
mongosh --eval "
use('test_database');
var userId = 'test-user-' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({
  user_id: userId,
  email: 'test.user.' + Date.now() + '@example.com',
  name: 'Test User',
  picture: 'https://via.placeholder.com/150',
  role: 'patient',
  created_at: new Date()
});
db.user_sessions.insertOne({
  user_id: userId,
  session_token: sessionToken,
  expires_at: new Date(Date.now() + 7*24*60*60*1000),
  created_at: new Date()
});
print('Session token: ' + sessionToken);
print('User ID: ' + userId);
"
```

### Step 2: Test Backend API
- GET /api/auth/me with Bearer YOUR_SESSION_TOKEN

### Step 3: Browser Testing
Set httpOnly cookie `session_token` and load the dashboard.

### Checklist
- User document has `user_id` field
- Session.user_id matches user.user_id
- All queries use `{"_id": 0}` projection
- /api/auth/me returns user data and not 401
