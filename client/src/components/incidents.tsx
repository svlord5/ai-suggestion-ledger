import { ChevronRightIcon, ImageIcon } from "lucide-react"

import { Empty, Panel } from "@/components/panel"
import { SeverityTag } from "@/components/severity"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Alert } from "@/lib/api"
import { full, hhmm, TZ } from "@/lib/time"

const RULE_NAMES: Record<string, string> = {
  person_at_night: "Person at night",
  loitering: "Loitering",
  repeat_vehicle: "Repeat vehicle",
  unknown_vehicle_night: "Unknown vehicle at night",
  restricted_zone: "Restricted zone",
  crowd: "Crowd",
  crowd_growing: "Crowd growing",
}

export const ruleName = (id: string) => RULE_NAMES[id] ?? id.replace(/_/g, " ")
const zone = (z: string) => z.replace(/_/g, " ")

/** Compact list for the overview. */
export function LatestIncidents({ alerts, onOpen, onViewAll }: { alerts: Alert[]; onOpen: (a: Alert) => void; onViewAll: () => void }) {
  return (
    <Panel
      title="Latest alerts"
      meta={alerts.length ? `${alerts.length} total · times in ${TZ}` : undefined}
      action={
        alerts.length > 0 && (
          <button onClick={onViewAll} className="text-xs text-muted-foreground hover:text-foreground">
            View all
          </button>
        )
      }
    >
      {alerts.length === 0 ? (
        <Empty>No alerts.</Empty>
      ) : (
        <ul className="divide-y">
          {alerts.slice(0, 5).map((a) => (
            <li key={a.alert_id}>
              <Tooltip>
                <TooltipTrigger asChild>
              <button onClick={() => onOpen(a)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/50">
                <SeverityTag severity={a.severity} className="mt-0.5 w-[4.5rem] shrink-0 justify-center" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{a.message.replace(/, \d\d:\d\d$/, "")}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {ruleName(a.rule_id)} · {zone(a.zone)}
                  </span>
                </span>
                <span className="font-mono text-xs text-muted-foreground">{hhmm(a.ts)}</span>
              </button>
                </TooltipTrigger>
                <AlertTip alert={a} />
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function AlertTip({ alert }: { alert: Alert }) {
  return (
    <TooltipContent side="left" className="max-w-xs space-y-1 text-left">
      <p className="font-medium">{full(alert.ts)}</p>
      <p className="opacity-80">{alert.reason}</p>
    </TooltipContent>
  )
}

/** Full incidents table. */
export function IncidentsTable({ alerts, onOpen }: { alerts: Alert[]; onOpen: (a: Alert) => void }) {
  return (
    <Panel title="All alerts" meta={`${alerts.length} alerts · sorted by severity, then time`}>
      {alerts.length === 0 ? (
        <Empty>No alerts in this run.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28 pl-4">Severity</TableHead>
              <TableHead className="w-24">Time ({TZ})</TableHead>
              <TableHead>Alert</TableHead>
              <TableHead className="hidden w-44 md:table-cell">Rule</TableHead>
              <TableHead className="hidden w-36 lg:table-cell">Zone</TableHead>
              <TableHead className="w-16 pr-4 text-right">Evidence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alerts.map((a) => (
              <TableRow key={a.alert_id} className="cursor-pointer" onClick={() => onOpen(a)}>
                <TableCell className="pl-4">
                  <SeverityTag severity={a.severity} />
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>{hhmm(a.ts)}</span>
                    </TooltipTrigger>
                    <TooltipContent>{full(a.ts)}</TooltipContent>
                  </Tooltip>
                </TableCell>
                <TableCell className="font-medium">{a.message.replace(/, \d\d:\d\d$/, "")}</TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{ruleName(a.rule_id)}</TableCell>
                <TableCell className="hidden capitalize text-muted-foreground lg:table-cell">{zone(a.zone)}</TableCell>
                <TableCell className="pr-4 text-right text-muted-foreground">
                  {a.snapshot_url ? <ImageIcon className="ml-auto size-4" /> : <ChevronRightIcon className="ml-auto size-4 opacity-40" />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}

/** Side panel with everything about one incident. */
export function IncidentSheet({ alert, onClose }: { alert: Alert | null; onClose: () => void }) {
  return (
    <Sheet open={!!alert} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        {alert && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <SeverityTag severity={alert.severity} className="text-foreground" />
                <span className="font-mono">{alert.alert_id}</span>
                <span className="font-mono">{full(alert.ts)}</span>
              </div>
              <SheetTitle className="text-base">{alert.message.replace(/, \d\d:\d\d$/, "")}</SheetTitle>
              <SheetDescription>
                {ruleName(alert.rule_id)} · <span className="capitalize">{zone(alert.zone)}</span>
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 overflow-y-auto p-4">
              {alert.snapshot_url && (
                <figure className="space-y-2">
                  <img src={alert.snapshot_url} alt="Alert evidence" className="w-full rounded-md border" />
                  <figcaption className="text-xs text-muted-foreground">Evidence frame · faces blurred</figcaption>
                </figure>
              )}
              <Field label="Recommended action">{alert.recommendation}</Field>
              <Field label="Why it fired">{alert.reason}</Field>
              <dl className="grid grid-cols-2 gap-4">
                <Field label="Frames">
                  <span className="font-mono text-xs">{alert.frame_ids.join(", ")}</span>
                </Field>
                {alert.lat !== null && alert.lon !== null && (
                  <Field label="Location">
                    <a
                      className="font-mono text-xs underline underline-offset-4"
                      href={`https://www.openstreetmap.org/?mlat=${alert.lat}&mlon=${alert.lon}#map=19/${alert.lat}/${alert.lon}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {alert.lat.toFixed(5)}, {alert.lon.toFixed(5)}
                    </a>
                  </Field>
                )}
              </dl>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm leading-relaxed">{children}</dd>
    </div>
  )
}
