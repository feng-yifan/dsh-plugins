# dsh-ask-silent-dismiss

Make DSH's `ask_user_question` card (legacy blocking mode) **close silently and end the current turn** when you dismiss all questions: no user message is sent and no assistant reply is produced; you then type your own message as a new turn.

## What it solves

- The `ask_user_question` card has a "dismiss" (放弃整组问题) and a "submit" action.
- In legacy blocking mode, dismissing makes the tool fail with `ASK_CANCELLED` and return to the model, which usually says something back — that is the "I clicked cancel but a message was still sent" behaviour.
- This plugin redefines dismiss as "end the turn": the question closes, the turn stops, and you say what you want.

## Behaviour

- It only matches when all three hold: the tool name is `ask_user_question`, the result is a failure, and the failure code is `ASK_CANCELLED`.
- On a match it calls `agent.cancel({ kind: 'user' }, { keepInbox: true })` to end the current turn (the same cancellation mechanism as the UI Stop button).
- `keepInbox: true` preserves input you had not sent yet.
- "Skip", "submit", normal answers, and permission approvals (which go through the separate `approval/request` event) are untouched.
- `ASK_CANCELLED` is produced only when the user dismisses the card in the client, so no other path is affected.

## Unavoidable trace

A tool call must resolve, so after dismissing:

- the `ask_user_question` tool row shows "cancelled";
- the turn may show a "stopped" marker.

Neither is a message bubble, and no assistant auto-reply or user message is produced.

## Limits

- Applies to the **legacy blocking** `ask_user_question` only.
- If you configure `tool-ask-user` with `mode: timed` (whose dismiss already means "close panel, send nothing, reopen from the tool call"), this plugin does not intervene — that form sends nothing anyway.
- Dismissing a plan-review card of the same tool also ends the turn (same path); this is intentional.

## Implementation

- Pure host plugin: registers no tool and injects no UI.
- Registers one `tools/execute` around-listener: after `next()` yields the normalized tool result, if it is an ask dismissal it calls `agent.cancel` to end the turn, then returns the result unchanged.
- It imports no `@deepseek-ai/*` runtime export (external plugins cannot resolve those inside a profile; doing so crashes on load); types are structural in `src/types.ts`.

## Build and test

```bash
pnpm --filter dsh-ask-silent-dismiss run build
pnpm --filter dsh-ask-silent-dismiss run verify
pnpm --filter dsh-ask-silent-dismiss run test
```

## Manual verification (this package is not installed by default)

1. Temporarily install it into a profile: `plugin_manager` `install_bundle` with `target` set to this package directory.
2. Start a new session and trigger an `ask_user_question`.
3. Dismiss all questions; expect the turn to end as "stopped" and the question row to read "cancelled", with no new user or assistant message.
4. Then send a message in the composer; it should run as a normal new turn.
5. Uninstall the plugin to restore.

## Configuration

The Cordis row `config` supports:

```yaml
- id: ask-silent-dismiss
  name: dsh-ask-silent-dismiss
  config:
    enabled: true   # set false to disable (default true)
```
