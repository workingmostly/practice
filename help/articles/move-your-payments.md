---
title: Move your payments
summary: Payments can’t be copied between apps, because each client has to agree to the new one. Here’s how to do it without charging anyone twice.
keywords: subscriptions stripe direct debit cards migrate transfer billing recurring switch charge twice
related: set-up-payments, client-subscriptions, request-a-payment
---
## Before you start
Make a list of who pays you, how much, how often and when their next payment is due. In your old app, look under payments, subscriptions or billing.

Then [connect Stripe or add your bank details](set-up-payments) in Practice. If you already have a Stripe account, sign in to it when Stripe asks.

>! Connecting the same Stripe account doesn’t move subscriptions across. Any that another app set up there will carry on until you cancel them.

## Move each client
1. Let their last payment go through in your old app.
2. Cancel their subscription there, before the next one is due.
3. In Practice, open [Billing](app:/billing?tab=subscriptions) and choose **New subscription**. Choose the client, the amount and how often.
4. Send them the link. Card payments start on the day they pay it, then repeat by themselves.

Send the link on the day their next payment would have been due, so they aren’t charged early.

## What to tell your clients
> Hi Tom, I’ve moved my payments to a new system. Your old payment is cancelled, so you won’t be charged twice. Please could you set up the new one here? It’s the same amount, and takes a minute with Apple Pay, Google Pay or a card.

## Clients who pay by bank transfer
They don’t need to change anything if your bank details are the same. Set up a subscription with **Bank transfer only** and Practice will add each payment to Billing when it’s due, so you can see who’s paid.

## Check it’s worked
After a week, look at both places. Every client should be active in one of them, and only one.
