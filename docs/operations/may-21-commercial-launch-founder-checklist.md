# May 21 Commercial Launch Founder Checklist

This checklist is for the founder to complete on May 20 before the planned May 21 commercial launch. AI staff can keep coding, testing, documenting, and preparing assets without these inputs, but commercial launch cannot be final until these items are confirmed.

## Founder Decisions

- Launch type: private paid pilot, public beta, or public commercial launch.
- Public positioning: "AI application backend for China teams" or revised wording.
- Pricing: first paid pilot price, renewal price, private deployment price, and any launch discount.
- First customer target: named customer, segment, or invited pilot list.
- Public claims: what we can say about China availability, private deployment, data security, and AI employee automation.
- Support promise: response time, support channel, and founder escalation rules.

## Accounts And Credentials

- Domain and DNS account.
- Cloud host account for production deployment.
- Docker-capable host or CI runner for full Postgres, Redis, and MinIO verification.
- Email sender provider or SMTP account.
- SMS provider account and signature approval, if phone login or SMS notification is needed.
- Payment account or bank collection path.
- Object storage provider, if production files will not use local MinIO.
- Model provider API keys for the first China-available AI integration.

## Legal And Compliance

- Company contracting entity.
- Invoice entity, tax number, and receiving bank account.
- Terms of service wording.
- Privacy policy wording.
- Data processing boundary for customer data.
- ICP status or decision to use an already compliant deployment channel.
- Contract template owner: founder, lawyer, customer template, or lightweight pilot order form.

## Launch Verification

- Production URL opens.
- Dashboard login works with a founder account.
- API status endpoint works.
- Project creation works.
- API key creation works.
- Auth email or SMS delivery works, or is explicitly disabled for the launch scope.
- Storage upload and download path works, or is explicitly disabled for the launch scope.
- Backup and restore plan has an owner.
- Incident contact and support channel are visible to launch users.

## Go / No-Go Rule

Go for May 21 only if:

- A production URL is reachable.
- The founder approves pricing and public wording.
- First customer or pilot audience is defined.
- Payment or bank collection path is ready.
- Contract or paid pilot order form is ready.
- Known disabled features are clearly documented.
- There is a rollback path and support owner.

No-go if:

- No production host is selected.
- No payment or collection path exists.
- Public claims are unapproved.
- Customer data handling is unclear.
- No one owns support after launch.

## Day-One Launch Message Draft

LingBase is preparing a paid pilot for teams building AI applications in China. The platform combines backend services, AI automation workflows, customer delivery templates, and founder-controlled approval gates so an AI application can move from demo to real delivery faster. Early users can join as paid pilot customers and help shape the production roadmap.
