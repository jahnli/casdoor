import * as React from "react";
import {Link} from "react-router-dom";
import {UserAvatar, UserAvatarInline, type UserAvatarProfile, type UserAvatarSize} from "@semi-intl/avatar/avatar";
import * as UserBackend from "@/backend/UserBackend";
import * as Setting from "@/lib/setting";

const pendingUsers = new Map<string, Promise<any>>();

function loadUser(organization: string, name: string) {
  const key = JSON.stringify([organization, name]);
  let pending = pendingUsers.get(key);
  if (!pending) {
    pending = UserBackend.getUser(organization, name)
      .then((res) => res.status === "ok" ? res.data : null)
      .catch(() => null)
      .finally(() => pendingUsers.delete(key));
    pendingUsers.set(key, pending);
  }
  return pending;
}

export function getEmployment(properties?: Record<string, unknown>) {
  return {
    department: String(properties?.department ?? "").trim(),
    jobLevel: String(properties?.job_level ?? "").trim(),
    hireDate: String(properties?.job_date ?? "").trim(),
  };
}

function getProfile(user: any, avatarUrl: string): UserAvatarProfile {
  const properties = user.properties ?? {};
  return {
    ...getEmployment(properties),
    backgroundUrl: properties.coverUrl,
    avatarUrl,
    name: user.displayName || user.name,
    userId: user.displayName && user.displayName !== user.name ? user.name : undefined,
    description: user.bio,
    company: user.affiliation,
    gender: user.gender,
    roles: user.isAdmin ? ["admin"] : undefined,
    email: user.email,
    employeeNumber: properties.job_number,
    jobTitle: properties.job_type,
    jobDescription: properties.job_description,
    phone: user.phone,
    birthday: user.birthday,
    ethnicity: properties.ethnicity,
    hometown: user.location,
    homepage: user.homepage,
  };
}

export function UserAccountLabel({user, withOwner = false}: {user: any; withOwner?: boolean}) {
  if (!user?.name) {
    return null;
  }
  const name = withOwner && user.owner ? `${user.owner}/${user.name}` : user.name;
  return <UserAvatarInline user={{name, avatarUrl: Setting.getEffectiveAvatarUrl(user)}} />;
}

export function UserReference({id, label = id}: {id: string; label?: string}) {
  return (
    <Link to={`/users/${id}`} title={id}>
      <UserAvatarInline user={{name: label}} size="small" />
    </Link>
  );
}

export function UserCell({user, organization, name, size, linkToUser = false}: {
  user?: any;
  organization?: string;
  name?: string;
  size?: UserAvatarSize;
  linkToUser?: boolean;
}) {
  const [loaded, setLoaded] = React.useState<{organization: string; name: string; user: any} | null>(null);

  const resolved = loaded && loaded.organization === organization && loaded.name === name ? loaded.user : null;
  const record = user ?? resolved ?? {owner: organization, name};
  if (!record.name) {
    return null;
  }

  const identity = Setting.getAvatarUser(record);
  const owner = record.owner || organization;
  const profilePath = `/users/${owner}/${encodeURIComponent(record.name)}`;
  return (
    <UserAvatar
      user={identity}
      size={size}
      width="list"
      href={identity.avatarUrl || undefined}
      target="_blank"
      locale={Setting.getLanguage()}
      profile={getProfile(record, identity.avatarUrl)}
      onHoverOpen={!user && !resolved && organization && name ? async() => {
        const profile = await loadUser(organization, name);
        setLoaded({organization, name, user: profile});
      } : undefined}
      renderText={linkToUser && owner ? (text, field) => (
        <Link to={profilePath} title={text} tabIndex={field === "userId" ? -1 : undefined}>
          {text}
        </Link>
      ) : undefined}
    />
  );
}
