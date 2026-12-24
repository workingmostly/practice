---
title: Switch from a spreadsheet, Notion or Google Contacts
short: From a spreadsheet
summary: Save your list as a CSV or Excel file, whichever tool it’s in, and add it to Practice.
keywords: google sheets excel numbers notion google contacts csv download save as xlsx export import
related: import-clients, switch-to-practice, share-content
---
## Get your sheet ready
Give each client their own row, with headings along the top. Only **Name** is needed:

| Name | Email | Phone | Goals | Notes |
|---|---|---|---|---|
| Ella Brooks | ella@example.com | 07700 900123 | Get stronger | Trains Mon and Thu |
| Tom Reid | tom@example.com | | Run a race | Bad left knee |

A title above the headings is fine. See [every heading Practice knows](import-clients#what-your-file-can-have-in-it).

## Google Sheets
1. Open the tab with your clients on. Only the tab you’re looking at is saved.
2. Choose **File**, then **Download**, then **Comma-separated values (.csv)**.

   ```sketch
   {"kind":"menu","app":"sheets","path":["File","Download","Comma-separated values (.csv)"],"around":[["","","*",""],["Microsoft Excel (.xlsx)","PDF (.pdf)","*"]],"alt":"The File menu in Google Sheets, with Download and then Comma-separated values highlighted"}
   ```

## Excel
There’s nothing to convert. Practice reads .xlsx files as they are, and uses the first sheet with anything on it. If your clients are on a different sheet, drag that one to the front first.

If you have an older .xls file:

1. Choose **File**, then **Save As**.
2. Change the file type to **Excel Workbook (.xlsx)** or **CSV**, and save.

## Numbers
1. Choose **File**, then **Export To**, then **CSV**.
2. If you have several tables, choose to make a file for each one.
3. Choose **Save**, pick a folder and choose **Export**.

   ```sketch
   {"kind":"menu","app":"numbers","path":["File","Export To","CSV…"],"around":[["","*",""],["PDF…","Excel…","*"]],"alt":"The File menu in Numbers, with Export To and then CSV highlighted"}
   ```

## Notion
1. Open your clients database as a full page.
2. Choose **•••** at the top right, then **Export**.
3. Choose **Markdown & CSV**, then **Export**.
4. Notion gives you a zip file. Open it, and use the CSV file inside.

   ```sketch
   {"kind":"dots","app":"notion","title":"Clients","item":"Export","alt":"A Notion database with its menu open and Export highlighted"}
   ```

## Google Contacts
1. In [Google Contacts](https://contacts.google.com), tick your clients.
2. Choose **More actions** (the three dots) at the top right, then **Export**.
3. Choose **Google CSV**, then **Export**.

   ```sketch
   {"kind":"list","app":"contacts","title":"Contacts","ticks":true,"button":"Export","alt":"Google Contacts with clients ticked and Export highlighted"}
   ```

## Add it to Practice
1. Open [Import](app:/clients?import=sheet) and choose **Google Sheets or Excel**.
2. Add your file, check everyone over and choose **Add clients**.

![Checking the clients before they’re added](import-review.webp)

In a hurry? Select the cells in your sheet, including the headings, copy them, and choose **Paste a list instead**.

## If your plans are in a spreadsheet too
[Build them once in Practice](move-your-plans), so clients get a link they can tick off as they train. If you’d rather keep a sheet as it is, add its link to [Content](share-content) and share it from there.
