-- Which run holds this user's slot. A run that finishes only releases the slot when it still
-- holds it, so a newer request can take over without the older one clearing the lock.
ALTER TABLE free_users ADD COLUMN busy_run TEXT;
