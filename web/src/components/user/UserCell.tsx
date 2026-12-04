import * as React from "react";
import {Link} from "react-router-dom";
import {UserAvatar, type UserAvatarHoverCard} from "@semi-intl/avatar/avatar";
import i18next from "i18next";
import {Shield} from "lucide-react";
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

function getHoverCard(user: any, avatarUrl: string): UserAvatarHoverCard {
  const properties = user.properties ?? {};
  const isFemale = user.gender === "Female";
  const hasGender = isFemale || user.gender === "Male";
  const fields: [key: string, chineseLabel: string, value: string | number | null | undefined][] = [
    ["user:Department name", "部门", properties.department],
    ["user:Job level", "岗位职级", properties.job_level],
    ["user:Work date", "入职日期", properties.job_date],
    ["general:Email", "邮箱", user.email],
    ["user:Job number", "工号", properties.job_number],
    ["user:Job type", "职务", properties.job_type],
    ["user:Job description", "职位描述", properties.job_description],
    ["general:Phone", "手机号", user.phone],
    ["user:Birthday", "出生日期", user.birthday],
    ["user:Ethnicity", "民族", properties.ethnicity],
    ["user:Location", "探亲地", user.location],
    ["user:Homepage", "个人主页", user.homepage],
  ];
  const isChinese = Setting.getLanguage() === "zh";

  return {
    backgroundUrl: properties.coverUrl,
    avatarUrl,
    name: user.displayName || user.name,
    userId: user.displayName && user.displayName !== user.name ? user.name : undefined,
    description: user.bio,
    company: user.affiliation,
    badges: hasGender || user.isAdmin ? (
      <>
        {hasGender && (
          <span aria-label={user.gender} className={isFemale ? "text-pink-500" : "text-sky-500"}>
            {isFemale ? "♀" : "♂"}
          </span>
        )}
        {user.isAdmin && <Shield size={14} className="shrink-0 text-primary" aria-label={i18next.t("user:Is admin")} />}
      </>
    ) : undefined,
    fields: fields.map(([key, chineseLabel, value]) => ({
      label: isChinese ? chineseLabel : i18next.t(key),
      value,
    })),
  };
}

export function UserCell({user, organization, name, linkToUser = false}: {
  user?: any;
  organization?: string;
  name?: string;
  linkToUser?: boolean;
}) {
  const [loaded, setLoaded] = React.useState<{organization: string; name: string; user: any} | null>(null);

  React.useEffect(() => {
    if (user || !organization || !name) {
      return;
    }
    let active = true;
    loadUser(organization, name).then((result) => {
      if (active) {
        setLoaded({organization, name, user: result});
      }
    });
    return () => { active = false; };
  }, [user, organization, name]);

  const resolved = loaded !== null && loaded.organization === organization && loaded.name === name;
  const profile = user ?? (resolved ? loaded.user : null);
  const record = profile ?? {owner: organization, name};
  if (!record.name) {
    return null;
  }
  if (!user && organization && name && !resolved) {
    return <div className="h-7" />;
  }

  const avatarUrl = Setting.getEffectiveAvatarUrl(record);
  const profilePath = `/users/${record.owner}/${encodeURIComponent(record.name)}`;
  return (
    <UserAvatar
      user={{name: record.displayName || record.name, userId: record.name, avatarUrl}}
      size={28}
      className="casdoor-user-identity w-fit"
      nameClassName={record.displayName ? undefined : "hidden"}
      href={avatarUrl || undefined}
      target="_blank"
      hoverCard={getHoverCard(record, avatarUrl)}
      hoverClassName="casdoor-user-identity"
      renderText={linkToUser ? (text, field) => text && (
        <Link
          to={profilePath}
          tabIndex={field === "userId" && record.displayName ? -1 : undefined}
          className="underline-offset-4 hover:underline focus-visible:underline"
        >
          {text}
        </Link>
      ) : undefined}
    />
  );
}
