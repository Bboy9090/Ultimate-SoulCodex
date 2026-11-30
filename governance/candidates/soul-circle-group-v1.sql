-- Candidate-only schema. Apply only to the explicitly disposable CI database.
-- NOT in the production migration journal or startup scripts.
BEGIN;
CREATE TABLE soul_circle_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('friends','partners','family')),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE soul_circle_group_members (
  group_id uuid NOT NULL REFERENCES soul_circle_groups(id) ON DELETE CASCADE,
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_ref uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  PRIMARY KEY(group_id,user_id)
);
CREATE INDEX sc_group_members_user_idx ON soul_circle_group_members(user_id);
CREATE TABLE soul_circle_group_invites (
  group_id uuid NOT NULL REFERENCES soul_circle_groups(id) ON DELETE CASCADE,
  target_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash varchar(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  friendship_id varchar NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(group_id,target_id)
);
CREATE INDEX sc_group_invites_target_idx ON soul_circle_group_invites(target_id);
CREATE TABLE soul_circle_group_previews (
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  token_hash varchar(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  selection jsonb NOT NULL CHECK (jsonb_typeof(selection) = 'object'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(group_id,subject_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '4320 hours')
);
CREATE TABLE soul_circle_group_audiences (
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  audience_id varchar NOT NULL,
  PRIMARY KEY(group_id,subject_id,audience_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_grants(group_id,subject_id) ON DELETE CASCADE,
  FOREIGN KEY(group_id,audience_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (subject_id <> audience_id)
);
-- Direct membership deletion (including an account FK cascade) invalidates
-- all consent for the old audience. Existing grants are removed, not recycled.
CREATE FUNCTION sc_group_membership_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gid uuid;
BEGIN
  gid := CASE WHEN TG_OP = 'DELETE' THEN OLD.group_id ELSE NEW.group_id END;
  UPDATE soul_circle_groups SET revision=revision+1 WHERE id=gid;
  DELETE FROM soul_circle_group_previews WHERE group_id=gid;
  DELETE FROM soul_circle_group_grants WHERE group_id=gid;
  RETURN NULL;
END $$;
CREATE TRIGGER sc_group_membership_changed_trigger
AFTER INSERT OR DELETE ON soul_circle_group_members
FOR EACH ROW EXECUTE FUNCTION sc_group_membership_changed();
-- A block removes affected group consent so lifting it cannot restore access.
CREATE FUNCTION sc_group_friendship_blocked() RETURNS trigger LANGUAGE plpgsql AS $sc_block$
BEGIN
  DELETE FROM soul_circle_group_previews p
  WHERE p.subject_id IN (NEW.user_low_id,NEW.user_high_id)
    AND EXISTS (SELECT 1 FROM soul_circle_group_members m WHERE m.group_id=p.group_id
      AND m.user_id=CASE WHEN p.subject_id=NEW.user_low_id THEN NEW.user_high_id ELSE NEW.user_low_id END);
  DELETE FROM soul_circle_group_grants g
  WHERE EXISTS (
    SELECT 1 FROM soul_circle_group_audiences a
    WHERE a.group_id=g.group_id AND a.subject_id=g.subject_id
      AND ((a.subject_id=NEW.user_low_id AND a.audience_id=NEW.user_high_id)
        OR (a.subject_id=NEW.user_high_id AND a.audience_id=NEW.user_low_id))
  );
  RETURN NULL;
END $sc_block$;
CREATE TRIGGER sc_group_friendship_blocked_trigger
AFTER UPDATE OF status ON soul_circle_links
FOR EACH ROW WHEN (NEW.status = 'blocked' AND OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION sc_group_friendship_blocked();
COMMIT;
),
  fingerprint varchar(64) NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  selection jsonb NOT NULL CHECK (jsonb_typeof(selection) = 'object'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(group_id,subject_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '4320 hours')
);
CREATE TABLE soul_circle_group_audiences (
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  audience_id varchar NOT NULL,
  PRIMARY KEY(group_id,subject_id,audience_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_grants(group_id,subject_id) ON DELETE CASCADE,
  FOREIGN KEY(group_id,audience_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (subject_id <> audience_id)
);
-- Direct membership deletion (including an account FK cascade) invalidates
-- all consent for the old audience. Existing grants are removed, not recycled.
CREATE FUNCTION sc_group_membership_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gid uuid;
BEGIN
  gid := CASE WHEN TG_OP = 'DELETE' THEN OLD.group_id ELSE NEW.group_id END;
  UPDATE soul_circle_groups SET revision=revision+1 WHERE id=gid;
  DELETE FROM soul_circle_group_grants WHERE group_id=gid;
  RETURN NULL;
END $$;
CREATE TRIGGER sc_group_membership_changed_trigger
AFTER INSERT OR DELETE ON soul_circle_group_members
FOR EACH ROW EXECUTE FUNCTION sc_group_membership_changed();
-- A block removes affected group consent so lifting it cannot restore access.
CREATE FUNCTION sc_group_friendship_blocked() RETURNS trigger LANGUAGE plpgsql AS $sc_block$
BEGIN
  DELETE FROM soul_circle_group_grants g
  WHERE EXISTS (
    SELECT 1 FROM soul_circle_group_audiences a
    WHERE a.group_id=g.group_id AND a.subject_id=g.subject_id
      AND ((a.subject_id=NEW.user_low_id AND a.audience_id=NEW.user_high_id)
        OR (a.subject_id=NEW.user_high_id AND a.audience_id=NEW.user_low_id))
  );
  RETURN NULL;
END $sc_block$;
CREATE TRIGGER sc_group_friendship_blocked_trigger
AFTER UPDATE OF status ON soul_circle_links
FOR EACH ROW WHEN (NEW.status = 'blocked' AND OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION sc_group_friendship_blocked();
COMMIT;
),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(group_id,subject_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE
);
CREATE TABLE soul_circle_group_grants (
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  selection jsonb NOT NULL CHECK (jsonb_typeof(selection) = 'object'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(group_id,subject_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '4320 hours')
);
CREATE TABLE soul_circle_group_audiences (
  group_id uuid NOT NULL,
  subject_id varchar NOT NULL,
  audience_id varchar NOT NULL,
  PRIMARY KEY(group_id,subject_id,audience_id),
  FOREIGN KEY(group_id,subject_id) REFERENCES soul_circle_group_grants(group_id,subject_id) ON DELETE CASCADE,
  FOREIGN KEY(group_id,audience_id) REFERENCES soul_circle_group_members(group_id,user_id) ON DELETE CASCADE,
  CHECK (subject_id <> audience_id)
);
-- Direct membership deletion (including an account FK cascade) invalidates
-- all consent for the old audience. Existing grants are removed, not recycled.
CREATE FUNCTION sc_group_membership_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gid uuid;
BEGIN
  gid := CASE WHEN TG_OP = 'DELETE' THEN OLD.group_id ELSE NEW.group_id END;
  UPDATE soul_circle_groups SET revision=revision+1 WHERE id=gid;
  DELETE FROM soul_circle_group_grants WHERE group_id=gid;
  RETURN NULL;
END $$;
CREATE TRIGGER sc_group_membership_changed_trigger
AFTER INSERT OR DELETE ON soul_circle_group_members
FOR EACH ROW EXECUTE FUNCTION sc_group_membership_changed();
-- A block removes affected group consent so lifting it cannot restore access.
CREATE FUNCTION sc_group_friendship_blocked() RETURNS trigger LANGUAGE plpgsql AS $sc_block$
BEGIN
  DELETE FROM soul_circle_group_grants g
  WHERE EXISTS (
    SELECT 1 FROM soul_circle_group_audiences a
    WHERE a.group_id=g.group_id AND a.subject_id=g.subject_id
      AND ((a.subject_id=NEW.user_low_id AND a.audience_id=NEW.user_high_id)
        OR (a.subject_id=NEW.user_high_id AND a.audience_id=NEW.user_low_id))
  );
  RETURN NULL;
END $sc_block$;
CREATE TRIGGER sc_group_friendship_blocked_trigger
AFTER UPDATE OF status ON soul_circle_links
FOR EACH ROW WHEN (NEW.status = 'blocked' AND OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION sc_group_friendship_blocked();
COMMIT;
