-- Repair names/avatars saved before profile edits propagated to room memberships.
-- Historical chat snapshots and departed/closed-room memberships stay unchanged.
UPDATE memberships m
SET display_name = i.name, avatar = i.avatar
FROM identities i, rooms r
WHERE m.identity_id = i.id AND m.room_id = r.id
  AND m.left_at IS NULL AND r.ended_at IS NULL
  AND (m.display_name IS DISTINCT FROM i.name OR m.avatar IS DISTINCT FROM i.avatar);
