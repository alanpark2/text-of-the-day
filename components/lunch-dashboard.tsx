"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCivilDate, type LunchMessage, type LunchSuccess, type LunchView } from "@/lib/rotation";
import { cn } from "cn";

const SMS_LIMIT = 160;

export function LunchDashboard({
  view,
  scriptSource,
}: {
  view: LunchView;
  scriptSource: string;
}) {
  return (
    <Tabs defaultValue="today" className="gap-4">
      <TabsList className="h-auto w-full flex-wrap justify-start">
        <TabsTrigger value="today">Today</TabsTrigger>
        <TabsTrigger value="messages">Messages</TabsTrigger>
        <TabsTrigger value="phones">Phones</TabsTrigger>
        <TabsTrigger value="setup">Setup</TabsTrigger>
      </TabsList>
      <TabsContent value="today">
        <TodayPanel view={view} />
      </TabsContent>
      <TabsContent value="messages">
        <MessagesPanel view={view} />
      </TabsContent>
      <TabsContent value="phones">
        <PhonesPanel view={view} />
      </TabsContent>
      <TabsContent value="setup">
        <SetupPanel view={view} scriptSource={scriptSource} />
      </TabsContent>
    </Tabs>
  );
}

function TodayPanel({ view }: { view: LunchView }) {
  if (view.source === "error") {
    return (
      <div className="flex flex-col gap-4">
        <StatusBanner view={view} />
        <Card>
          <CardHeader>
            <CardTitle>The sheet did not load</CardTitle>
            <CardDescription>{view.error}</CardDescription>
          </CardHeader>
          <CardContent>
            <p>Fix the sheet or the script, then reload. Setup lists each step.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { payload } = view;
  const characters = Array.from(payload.message).length;

  return (
    <div className="flex flex-col gap-4">
      <StatusBanner view={view} />
      <Card>
        <CardHeader>
          <CardDescription>{formatCivilDate(payload.date)}</CardDescription>
          <CardTitle className="text-xl">
            {payload.skip
              ? "No text today"
              : `Message ${displayIndex(payload.messageIndex)} of ${payload.messageCount}`}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {payload.skip ? (
            <p>{payload.reason}</p>
          ) : (
            <p className="text-lg leading-relaxed whitespace-pre-wrap">{payload.message}</p>
          )}
          {!payload.skip && characters > SMS_LIMIT ? (
            <p className="text-sm text-destructive">
              This text is {characters} characters. Phones may split it into more than one SMS.
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">{scheduleSentence(payload)}</p>
          <p className="text-sm text-muted-foreground">{recipientSentence(payload.phones.length)}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription>{formatCivilDate(payload.nextDate)}</CardDescription>
          <CardTitle>
            Next, message {displayIndex(payload.nextMessageIndex)} of {payload.messageCount}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="leading-relaxed whitespace-pre-wrap">{payload.nextMessage}</p>
        </CardContent>
      </Card>
      <RecipientList payload={payload} />
    </div>
  );
}

function MessagesPanel({ view }: { view: LunchView }) {
  if (view.source === "error") return <EmptySheet noun="messages" />;
  const { payload } = view;
  if (payload.messages.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No messages yet</CardTitle>
          <CardDescription>Add a row under the message column on the Messages tab.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <StatusBanner view={view} />
      <ul className="flex flex-col gap-2">
        {payload.messages.map((message, index) => {
          const badge = messageBadge(message, payload);
          const current = badge === "Today" || (payload.skip && badge === "Next");
          return (
            <li
              key={`${index}-${message.text}`}
              className={cn(
                "rounded-xl border px-4 py-3",
                current ? "border-primary bg-accent" : "border-border bg-card",
                !message.active && "opacity-70",
              )}
            >
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  {message.rotationIndex === null ? "Not in the rotation" : `Row ${message.rotationIndex + 1}`}
                </span>
                {badge ? <Badge variant={badge === "Off" ? "outline" : "default"}>{badge}</Badge> : null}
              </div>
              <p className="whitespace-pre-wrap">{message.text}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PhonesPanel({ view }: { view: LunchView }) {
  if (view.source === "error") return <EmptySheet noun="phone numbers" />;
  const { payload } = view;
  if (payload.recipients.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No phone numbers yet</CardTitle>
          <CardDescription>Add a row under the phone column on the Phones tab.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <StatusBanner view={view} />
      <p className="text-sm text-muted-foreground">{recipientSentence(payload.phones.length)}</p>
      <ul className="flex flex-col gap-2">
        {payload.recipients.map((recipient) => (
          <li
            key={recipient.phone}
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3",
              !recipient.active && "opacity-70",
            )}
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{recipient.name || "No name"}</p>
              <p className="break-all text-muted-foreground">{recipient.phone}</p>
            </div>
            <Badge variant={recipient.active ? "secondary" : "outline"}>
              {recipient.active ? "Will receive" : "Skipped"}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SetupPanel({ view, scriptSource }: { view: LunchView; scriptSource: string }) {
  const scriptUrl = view.source === "sheet" || view.source === "error" ? view.scriptUrl : null;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Make the sheet</CardTitle>
          <CardDescription>Row 1 is the header. Data starts on row 2.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p>
            <span className="font-medium">Messages.</span> Column <code>message</code>, optional{" "}
            <code>active</code>. A blank active cell is included. <code>no</code>, <code>false</code>,{" "}
            <code>0</code>, or <code>n</code> skips that row. Blank messages are ignored.
          </p>
          <p>
            <span className="font-medium">Phones.</span> Column <code>phone</code>, optional{" "}
            <code>name</code>, optional <code>active</code> with the same skip rule. Format the phone
            column as plain text. The text is sent exactly as the cell shows it. The same number twice
            is texted once.
          </p>
          <p>
            <span className="font-medium">Settings.</span> Columns <code>key</code> and <code>value</code>.
          </p>
          <ul className="list-disc pl-5">
            <li>
              <code>anchorDate</code> is required, as <code>YYYY-MM-DD</code>. Type it as plain text so
              the sheet does not shift the day. That date sends the first message. The next sending day
              sends the next row.
            </li>
            <li>
              <code>timezone</code> is optional and defaults to <code>America/Denver</code>.
            </li>
            <li>
              <code>days</code> is optional and defaults to <code>all</code>. Set <code>weekdays</code> to
              send Monday through Friday only. Saturday and Sunday send nothing, and Monday continues
              with the next message.
            </li>
          </ul>
          <p>
            If <code>anchorDate</code> is missing, nothing is texted. A missed day moves on. After the
            last message, the list starts over at the first row.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Deploy the script</CardTitle>
          <CardDescription>
            The phone cannot sign in to this site, so it calls a script that lives on the sheet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <ol className="list-decimal pl-5 flex flex-col gap-2">
            <li>
              The script is pushed to the Apps Script project on your sheet with clasp. Open Extensions → Apps
              Script to confirm the code is there. If the editor is still empty, paste the script below once.
            </li>
            <li>Open Project Settings and add a script property named <code>LUNCH_TOKEN</code>. Use a long random value.</li>
            <li>
              Deploy → New deployment → Web app. Execute as <span className="font-medium">Me</span>. Who has
              access: <span className="font-medium">Anyone</span>. Authorize when Google asks.
            </li>
            <li>Copy the web app URL. It ends in <code>/exec</code>.</li>
            <li>
              After a clasp push, deploy a new version. An old deployment keeps the old code.
            </li>
          </ol>
          <p>
            Apps Script cannot see a custom header, so the token travels on the URL as <code>?token=</code>.
            Anyone with that full URL can read the phone list. Keep the token private.
          </p>
          {scriptSource ? (
            <>
              <CopyScript source={scriptSource} />
              <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">
                {scriptSource}
              </pre>
            </>
          ) : (
            <p>The script file could not be read. It belongs at apps-script/Code.gs in the project.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Connect this site</CardTitle>
          <CardDescription>
            The published app reads two secrets. It does not use a file on the computer that built it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p>
            Add them under{" "}
            <a className="underline" href="https://cursor.com/dashboard/apps/security/secrets">
              Apps → App Secrets
            </a>
            .
          </p>
          <ul className="list-disc pl-5">
            <li>
              <code>LUNCH_SCRIPT_URL</code> is the <code>/exec</code> URL from the deployment.
            </li>
            <li>
              <code>LUNCH_SCRIPT_TOKEN</code> is the same value as the script property <code>LUNCH_TOKEN</code>.
            </li>
          </ul>
          <p>Until both are set, this page shows sample notes and 555 numbers, and nothing is texted.</p>
          {scriptUrl ? (
            <p className="break-all">
              Script URL: <code>{scriptUrl}</code>
            </p>
          ) : (
            <p>No script URL is connected yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Point MacroDroid at the script</CardTitle>
          <CardDescription>
            Keep the day and time trigger you already use. The phone has to be on.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p>Use a current MacroDroid that has JSON Parse and Iterate Dictionary/Array.</p>
          <ol className="list-decimal pl-5 flex flex-col gap-2">
            <li>HTTP Request, method GET. Turn on Block next action until complete.</li>
            <li>
              URL: the script URL, then the token, then a value that changes every run so Google does not
              reuse yesterday&apos;s answer. Put the date and time in from MacroDroid&apos;s magic-text picker
              if a piece shows up blank.
            </li>
            <li>Save the response body to a string named <code>lunch_json</code> and the HTTP status to an integer named <code>http_code</code>.</li>
            <li>Continue only when <code>http_code</code> is 200.</li>
            <li>JSON Parse <code>lunch_json</code> into a dictionary named <code>lunch</code>.</li>
            <li>
              Continue only when <code>{"{v=lunch[ok]}"}</code> is true and <code>{"{v=lunch[skip]}"}</code> is
              false.
            </li>
            <li>Iterate the <code>phones</code> array inside <code>lunch</code>, not the whole dictionary.</li>
            <li>
              Inside the loop, send an SMS to <code>{"{iterator_value}"}</code> with the message{" "}
              <code>{"{v=lunch[message]}"}</code>, then wait 2 seconds.
            </li>
            <li>End the loop.</li>
          </ol>
          <p className="break-all rounded-lg bg-muted p-3 font-mono text-xs">
            {macroUrl(scriptUrl)}
          </p>
          <p>
            <code>YOUR_TOKEN</code> stands in for <code>LUNCH_TOKEN</code>. The site never shows the real
            token. Run the macro once against a single test number before the full list. A long list can
            take a while because of the pause between texts.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBanner({ view }: { view: LunchView }) {
  if (view.source === "sample") {
    return (
      <div className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-sm">
        <p className="font-medium">Sample data</p>
        <p className="mt-1 text-muted-foreground">
          These notes and 555 numbers are not your sheet. Connect the Google Sheet on Setup when you
          are ready. Nothing here is texted.
        </p>
      </div>
    );
  }
  if (view.source === "error") {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
        <p className="font-medium">The sheet did not load</p>
        <p className="mt-1">{view.error}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
      <p>Read from your Google Sheet just now. Time zone {view.payload.timezone}.</p>
      <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }))} href="/">
        Reload
      </Link>
    </div>
  );
}

function EmptySheet({ noun }: { noun: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Nothing to show</CardTitle>
        <CardDescription>The sheet did not load, so there are no {noun} on this tab.</CardDescription>
      </CardHeader>
    </Card>
  );
}

function RecipientList({ payload }: { payload: LunchSuccess }) {
  const sending = payload.recipients.filter((recipient) => recipient.active);
  if (payload.skip) return null;
  if (sending.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No phone numbers yet</CardTitle>
          <CardDescription>
            The macro would send this text to nobody. Add numbers on the Phones tab.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Who gets it</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {sending.map((recipient) => (
            <li key={recipient.phone} className="flex items-baseline justify-between gap-3">
              <span className="truncate">{recipient.name || "No name"}</span>
              <span className="break-all text-muted-foreground">{recipient.phone}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function CopyScript({ source }: { source: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(source);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : "Copy script"}
    </Button>
  );
}

function displayIndex(index: number | null): number {
  return index === null ? 0 : index + 1;
}

function recipientSentence(count: number): string {
  if (count === 0) return "Nobody is on the send list.";
  if (count === 1) return "1 person gets this text.";
  return `${count} people get this text.`;
}

function scheduleSentence(payload: LunchSuccess): string {
  if (payload.days === "weekdays") {
    return "Sends Monday through Friday. A missed weekday moves on, and the list starts over after the last message.";
  }
  return "Sends every day. A missed day moves on, and the list starts over after the last message.";
}

function messageBadge(message: LunchMessage, payload: LunchSuccess): string | null {
  if (!message.active || message.rotationIndex === null) return "Off";
  if (!payload.skip && message.rotationIndex === payload.messageIndex) return "Today";
  if (message.rotationIndex === payload.nextMessageIndex) return "Next";
  return null;
}

function macroUrl(scriptUrl: string | null): string {
  const base = scriptUrl ?? "https://script.google.com/macros/s/YOUR_DEPLOYMENT/exec";
  const join = base.includes("?") ? "&" : "?";
  return `${base}${join}token=YOUR_TOKEN&d={year}{month}{day}{hour}{minute}{second}`;
}
