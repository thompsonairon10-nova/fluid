---
name: adb-access-diagnostics
description: Diagnose NovaPhone ADB authorization, Android permissions, and app access failures using the existing connection.
---

# ADB access diagnostics and recovery

Use for NovaPhone ADB authorization, permission denied, app access, and security confirmation failures.

1. Explain the check briefly. Call `phone_debug` with action `devices`. Report the observed device state; never expose serial numbers unnecessarily.
2. If the device is unauthorized, ask the owner to approve the Android USB debugging prompt. If offline or absent, report that state and inspect existing connection status. Do not reconnect, pair, restart ADB, or change connection settings.
3. For an authorized device, call `phone_debug` action `state` and `diagnose` for the relevant package. Use only the minimum logs needed and redact private data. Distinguish a failed diagnostic from a confirmed permission failure.
4. Identify the specific permission or app check from actual results. Explain the supported settings or authorization step. For NovaPhone source, inspect the actual implementation and tests before suggesting a targeted repair. Keep security confirmations and existing pairing intact.
5. Once the owner completes any required confirmation, repeat the relevant diagnostic and report the real result. If still blocked, explain the observed error and the next authorized option. Never claim success without evidence.
