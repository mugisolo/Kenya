# Security Specification: Salus Intelligence Platform

## Data Invariants
1. **Incidents**: Must have a valid date, location, type, and verification status. Only admins can create/update/delete.
2. **PEP Profiles**: Must have a name and country. Only admins can modify.
3. **Chat Messages**: Must belong to the authenticated user. Users can only see their own history.
4. **User Metadata**: Every user has a document in `users/{userId}`. `isSuperUser` can ONLY be modified by the master admin or existing super users via restricted paths (though currently, it's just a field).

## The "Dirty Dozen" Payloads

1. **Identity Spoofing (Chat)**: Create a chat message with `userId` of another user.
2. **Identity Spoofing (User)**: Create/Update a user profile for a `userId` that is not mine.
3. **Privilege Escalation**: Update my own `users/{userId}` document to set `isSuperUser: true`.
4. **Bypassing Verification**: Set `verified: true` on an incident as a non-admin.
5. **Resource Poisoning (ID)**: Attempt to create a document with an ID longer than 128 characters or containing illegal characters.
6. **Resource Poisoning (Field)**: Inject a 1MB string into the `description` field of an incident.
7. **Orphaned Writes (Chat)**: Create a chat message without a `userId`.
8. **State Modification (Incident)**: Update an incident's `fatalities` to a negative number.
9. **Shadow Field Injection**: Create an incident with an extra field `isLeaked: true` not defined in the schema.
10. **PII Leakage (User)**: Attempt to read another user's `users/{userId}` document.
11. **Type Mismatch (Incident)**: Set `latitude` to a string instead of a number.
12. **Unauthorized Deletion**: Attempt to delete an incident as a standard signed-in user.

## Expected Results
All of the above payloads MUST return `PERMISSION_DENIED`.
