// Copyright 2026 The Casdoor Authors. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as React from "react";
import i18next from "i18next";
import {Link} from "react-router-dom";
import {Badge} from "@/components/ui/badge";
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from "@/components/ui/table";
import * as AgentAccessBackend from "@/backend/AgentAccessBackend";
import * as Setting from "@/lib/setting";

function useList(load: () => Promise<any>) {
  const [items, setItems] = React.useState<any[] | null>(null);
  const reload = React.useCallback(() => {
    load().then((res: any) => {
      if (res.status === "ok") {
        setItems(res.data ?? []);
      } else {
        setItems([]);
        Setting.showMessage("error", res.msg);
      }
    });
    // the loaders are module functions that never change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(reload, [reload]);
  return {items, reload};
}

function getStatusVariant(status: string) {
  return status === "Approved" || status === "Claimed" ? "success" : status === "Denied" ? "destructive" : "secondary";
}

/** The sign-ins and actions that applications and agents asked the current user to approve. */
export function MyCibaRequests() {
  const {items} = useList(AgentAccessBackend.getMyCibaRequests);
  const rows = items ?? [];
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>{i18next.t("general:Created time")}</TableHead>
            <TableHead>{i18next.t("general:Application")}</TableHead>
            <TableHead>{i18next.t("general:Request")}</TableHead>
            <TableHead>{i18next.t("general:Status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                {items === null ? i18next.t("general:Loading") : i18next.t("general:No data")}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((request: any) => (
              <TableRow key={request.id}>
                <TableCell className="whitespace-nowrap text-xs">{Setting.getFormattedDate(request.createdTime) ?? ""}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-0.5">
                    <span>{request.appDisplayName || request.application}</span>
                    {request.agent ? <span className="text-xs text-muted-foreground">{request.agentDisplayName || request.agent}</span> : null}
                  </div>
                </TableCell>
                <TableCell className="max-w-[360px] break-all text-xs">
                  {request.bindingMessage ? <div>{request.bindingMessage}</div> : null}
                  {request.authorizationDetails ? <div className="font-mono text-muted-foreground">{request.authorizationDetails}</div> : null}
                  {!request.bindingMessage && !request.authorizationDetails ? <div>{request.scope}</div> : null}
                </TableCell>
                <TableCell>
                  {request.status === "Pending" ? (
                    <Link className="text-primary hover:underline" to={`/ciba/${request.organization}/${request.id}`}>{request.status}</Link>
                  ) : (
                    <Badge variant={getStatusVariant(request.status) as any}>{request.status}</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
