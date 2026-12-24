---
title: Switch from CoachRx
short: From CoachRx
summary: CoachRx has a full client export, and Practice reads its columns.
keywords: coach rx opex export csv client list migrate transfer import
related: import-clients, move-your-plans, move-your-payments
---
## Export your clients
1. In CoachRx, open **Clients**.
2. To export just your current clients, filter the list to **Active** first.
3. Choose **Export All (CSV)** at the top right. If you’ve filtered the list, it says **Export Filtered List (CSV)**.
4. Leave every column ticked and choose **Export**.

   ```sketch
   {"kind":"list","app":"coachrx","title":"Clients","button":"Export All (CSV)","then":{"title":"Choose columns","lines":["Client Name","Client Email","Status","Phone Number"],"button":"Export"},"alt":"The CoachRx client list with Export All highlighted, then a box of columns with Export highlighted"}
   ```

The file downloads straight away, named something like `clients-export-2026-12-24.csv`. See [CoachRx’s own guide](https://intercom.help/coachrx/en/articles/14473855-how-to-export-your-client-list-as-a-csv).

## Add them to Practice
1. Open [Import](app:/clients?import=coachrx) and choose **CoachRx**.
2. Add the file, check everyone over and choose **Add clients**.

| From CoachRx | In Practice |
|---|---|
| Client name, email and phone number | Name, email and phone |
| Status | Active stays active. Inactive becomes archived |
| Start date | Started |
| Birthday, sex, height, weight, location, address, tags, referred by and emergency contact | Added to their notes |
| Coach, card, plan and payment details | Not brought over |

## Save your clients’ workouts
1. Open a client’s calendar and choose **Export Workouts from calendar**.
2. Pick the dates, add your email address and choose **Export Client Workouts**.

You’ll get them by email. Practice can’t import workout history, so keep the file for your records. More in [CoachRx’s guide](https://intercom.help/coachrx/en/articles/14077482-exporting-data-from-coachrx), which also covers exporting your revenue.

Next, [build your plans in Practice](move-your-plans) and [set up payments](move-your-payments).
