# Satvik Urja on AWS

## What is built, and why

    Browser -> CloudFront -> pages:  private S3 bucket
                          -> /api/*: one EC2 server, port 4000, over AWS's private network
                                     Node.js API -> PostgreSQL on the same server

| Part | Why |
|---|---|
| CloudFront | One HTTPS address for pages and API, served near the buyer. The catalogue and pictures are cached |
| S3 site bucket | The website's files. Private: only CloudFront can read them |
| EC2 `t4g.small` | The API and the database. CPU credits are `standard`, so busy spells cannot add cost |
| VPC origin | CloudFront reaches the server privately. The server has **no** open ports, no SSH and no certificate to renew |
| S3 data bucket | Releases, database backups (kept 30 days) and pictures (kept for good) |
| Parameter Store | Payment and email keys, outside the code |
| CloudWatch, SNS | Six alarms by email: server check, shop unhealthy, no backup for 24 hours, disk, memory, CPU credits |

The server has a public address only so it can reach Razorpay, Resend and package downloads. A NAT gateway would cost more than the server. Nothing can connect to it from outside.

Limit of this design: one server. If it fails, the shop is down until it is back.

## What it costs each month

Check current prices for your selected Region in the AWS Pricing Calculator. The items are:

- EC2 `t4g.small` hours (the largest item)
- 20 GB gp3 disk
- One public IPv4 address
- S3 storage and requests
- CloudFront data and requests
- Data sent from the server to the internet
- CloudWatch: 6 alarms and 4 custom metrics, within its free allowance of 10 each
- SNS emails, Parameter Store standard parameters: normally nothing

Not AWS: the domain, Razorpay fees, email above Resend's free allowance.

## Before you start

1. Install the AWS CLI (version 2), Node.js 22 and git.
2. Find your **selected Region**: AWS Settings (settings.aws.com) > View all projects > Overview > Additional Info > Region. Mumbai is `ap-south-1`.
3. Sign in and give the profile that Region:

       aws login --profile satvik-urja
       aws configure set region <your Region> --profile satvik-urja

Every command below takes `--profile <name>`; the default is `satvik-urja`. Run them from the repository folder.

## First setup, in order

1. **Look around.** Changes nothing.

       node infra/aws.mjs check

2. **See what would be created**, then create it. Without `--yes` nothing is left behind.

       node infra/aws.mjs stack --email you@example.com
       node infra/aws.mjs stack --email you@example.com --yes

   It takes 15 to 30 minutes and makes two passes: the second lets CloudFront's security group reach the server. Then **click the link in the "AWS Notification - Subscription Confirmation" email**, or no alarm will reach you. Until `setup` and the first deploy are done, the "no backup" and "not healthy" alarms show as ALARM; that is expected. A new server also has no CPU credits, so the credit alarm shows at first and `setup` is slow.

3. **Prepare the server** (Node.js, PostgreSQL, swap, timers, nightly security updates). Safe to run again.

       node infra/aws.mjs setup

4. **Put in the keys** (next section): in Parameter Store now, or in the admin panel after step 6. Do this before real buyers arrive: without the Razorpay keys the shop cannot take payment.

5. **Publish the shop.** Commit first; it refuses otherwise.

       node infra/aws.mjs deploy

   It backs up, installs the release, updates the database, checks `/api/v1/health` (going back to the previous release if that fails), and only then uploads the website. The first run imports the catalogue.

6. **Make your admin login.** In the EC2 console, select the server > Connect > Session Manager, then:

       sudo satvik-create-admin you@example.com "Your Name"

   The temporary password is shown once.

7. **Check.**

       node infra/aws.mjs status
       node infra/aws.mjs restore-test

## Keys and settings

**Never put these in chat, email or git.**

**The easy way** is the admin panel: log in as an owner and open **Keys & Emails**. A change takes effect at once, without a restart.

Parameter Store is optional. It is used for whatever the panel has not set, and it is the only place for `SITE_URL`.

What the panel saves is encrypted with a key the server makes for itself in `/etc/satvik/settings.key`. That key is deliberately not in the backups: after restoring to a **new** server, the keys must be typed into the panel again.

For Parameter Store, the project owner does this in the AWS console: Systems Manager > Parameter Store > Create parameter. Name as below, Tier "Standard", Type **SecureString**, KMS key left at the default `alias/aws/ssm`.

| Name | Value |
|---|---|
| `/satvik-urja/RAZORPAY_KEY_ID` | From the Razorpay dashboard (test keys until launch) |
| `/satvik-urja/RAZORPAY_KEY_SECRET` | From the Razorpay dashboard |
| `/satvik-urja/RAZORPAY_WEBHOOK_SECRET` | The secret you give the webhook |
| `/satvik-urja/RESEND_API_KEY` | From Resend |
| `/satvik-urja/NOTIFY_EMAIL` | Where order and lead emails go |
| `/satvik-urja/NOTIFY_FROM` | Sender, on a domain verified in Resend |
| `/satvik-urja/SITE_URL` | The website address, e.g. `https://d1234.cloudfront.net`, nothing after it |

Any of them may be left out. The server reads them when the API starts. After a change, restart it: run `node infra/aws.mjs setup`, or in Session Manager `sudo systemctl restart satvik-api`.

In the Razorpay dashboard, add a webhook to `<website address>/api/v1/webhooks/razorpay` with the events `order.paid`, `refund.processed` and `refund.failed`, and switch automatic payment capture on.

## Moving to your own domain

Until then the site runs on its `cloudfront.net` address and tells search engines not to list it.

1. Switch the console's Region to **N. Virginia (us-east-1)**, only for this. Certificate Manager > Request a public certificate for `example.com` and `www.example.com`, DNS validation. Add the records it shows at your DNS provider and wait for "Issued".
2. Connect it:

       node infra/aws.mjs stack --domain example.com --certificate <certificate ARN> --yes

3. In DNS, point both names at the `cloudfront.net` address: `www` with a CNAME; the bare domain needs an ALIAS/ANAME record (or Route 53), because a CNAME is not allowed there.
4. Change `SITE_URL`, the Razorpay webhook address and Resend's verified domain, then restart the API.

## Everyday use

| To | Run |
|---|---|
| Publish a change | commit, then `node infra/aws.mjs deploy` |
| Change the AWS setup | `node infra/aws.mjs stack` (look), then add `--yes` |
| Change the server scripts | `node infra/aws.mjs setup` |
| See health, last backup, alarms, timers | `node infra/aws.mjs status` |
| Check a backup can be restored (every few months) | `node infra/aws.mjs restore-test` |
| Read the server's log (Session Manager) | `journalctl -u satvik-api` |

Database migrations only go forward. Going back to an older release keeps the newer tables.

`stack` refuses any change that would replace or remove the server or a bucket. `--allow-replacement` overrides it, but do not use it for the server: CloudFront's VPC origin cannot be pointed at a new server while in use. Follow "The server is lost" instead.

## Restoring

Backups run every 6 hours, so at most 6 hours of changes can be lost. Paid orders can also be checked against Razorpay.

**Bad data on a working server.** Find the backup's name in the S3 console (data bucket, `database/`), then in Session Manager:

    sudo /opt/satvik/bin/restore.sh --live database/<time>.dump --yes

It restores into a new database, keeps the old one under another name, swaps them and starts the API. Orders placed after that backup are only in the old one.

**The server is lost.** The buckets survive. Delete the stack (see below, but keep the buckets), run `stack`, `setup` and `deploy` again, copy `database/` and `media/` from the old data bucket to the new one in the S3 console, then run the `--live` command. Without your own domain the website address changes. Keys saved in the admin panel cannot be read on the new server: type them in again.

## If a spend limit pauses the project

Spend limits are set in AWS Settings > Billing, by a project owner.

- Leave **"Pause idle resources"** and **"Pause top cost drivers"** off: a quiet shop's server can count as idle.
- Near the limit, AWS stops new resources from being created. The running shop keeps running.
- At the limit, AWS **pauses the project and stops everything**. The shop is down; data is kept.
- To resume, raise the limit in AWS Settings, then start the server in the EC2 console if it did not start itself. The API starts with it. Run `node infra/aws.mjs status`.
- **A project left paused for 90 days is permanently deleted.**

## Removing everything

This deletes the shop and its data. Download anything you want to keep first.

1. EC2 console: select the server > Actions > Instance settings > turn off termination protection, then terminate it.
2. CloudFormation console: the stack `satvik-urja` > turn off termination protection, then delete. If the VPC will not delete, remove the `CloudFront-VPCOrigins-Service-SG` security group and delete again.
3. S3 console: empty, then delete, the two buckets (they are kept on purpose).
4. Delete the `/satvik-urja/` parameters, and the certificate if you made one.

If the very first creation fails and the stack ends in `ROLLBACK_FAILED` on the server, turn off its termination protection and delete the stack. A new project may also need AWS to verify it before CloudFront can be used; the error message says so.

Team members are invited by email in AWS Settings.

## Testing without AWS

    cd backend && npm test
    node --test infra/test/*.test.js
    bash infra/test/container.sh      # needs Docker; uses a fake aws command
    uvx cfn-lint infra/template.yaml

## Search engines

The site's address is https://www.satvikurja.com and pages end in `.html`. An older copy on Vercel used addresses without it (`/about`), which `vercel-site/vercel.json` forwards. CloudFront does not read that file, so add the same forwarding, and a redirect from the bare domain to `www`, before moving the domain to AWS. After adding or removing a product or page, update `vercel-site/sitemap.xml` (`npm test` in `backend` checks it against the built-in catalogue; products added only in the admin are not checked).
