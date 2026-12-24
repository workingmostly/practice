---
title: Import your clients
short: Import clients
summary: Bring in a whole list at once, from a file or by pasting it. You check everyone before they’re added.
keywords: csv excel xlsx spreadsheet upload bulk columns headers format paste list file template migrate
related: switch-to-practice, switch-from-a-spreadsheet, free-and-pro
---
You’ll be asked about this when you first set up your practice. To do it later, open [Clients](app:/clients?import=1) and choose **Import**.

## Add your list
1. Choose where your clients are now. You’ll see the quickest way to get them out.

   ![Choosing where your clients are now](import-pick.webp)
2. Add your file, or choose **Paste a list instead**.

   ![Adding a file from TrueCoach](import-file.webp)
3. Check everyone over. Change anyone’s status, or press the cross to leave them out.

   ![Checking the clients before they’re added](import-review.webp)
4. Choose **Add clients**. They won’t get a message.

## Who comes in active
Active clients take a seat, and your first two seats are free. If you have more clients than free seats, the rest come in as **Paused**. Paused clients are free, and keep all their details.

Make someone active when you’re ready to coach them in Practice: open them, choose **Edit** under Details and change their status. More than two active clients needs [Pro](free-and-pro), at £2 a month for each extra one.

## What your file can have in it
A CSV or Excel (.xlsx) file, with one client on each row and headings along the top. Only a name is needed. Practice looks for these headings, and capital letters don’t matter:

| Practice saves | Headings it looks for |
|---|---|
| Name | Name, Full name, Client, Client name, or First name and Last name |
| Email | Email, Email address, Client email |
| Phone | Phone, Phone number, Mobile, Telephone, WhatsApp |
| Goals | Goals or Goal. Put a comma or semicolon between them |
| Status | Status, Client status, Client state |
| Started | Start date, Started, Joined, Client since |
| Notes | Notes, Comments |

Birthday, gender, location, address, height, weight, tags, injuries and emergency contact are added to the client’s notes, so you don’t lose them. Any other columns are ignored.

## Paste a list
Handy when your old app has no export. Put each client on their own line, with their email or phone number if you have it:

`Ella Brooks, ella@example.com, 07700 900123`

You can also copy straight from a page or a spreadsheet. Practice works out which part is the name, the email and the number, even when they’re on separate lines.

## If something looks wrong
- **We couldn’t find any names.** Check the first row has a heading called Name.
- **There are extra rows.** Copied pages can bring buttons and labels with them. Press the cross beside anything that isn’t a client.
- **Someone’s missing.** Rows with no name are left out, and so is the same person twice.
- **Clients already here.** Anyone with the same email, or the same name and no email, is left as they are. It’s safe to import the same file again.
- **Dates are the wrong way round.** 3/4/2026 is read as 3 April. Use 2026-04-03 to be certain.
- **It’s a Numbers or older Excel file.** Save it as a CSV first. [Here’s how](switch-from-a-spreadsheet).

You can import up to 2,000 clients at a time.
