# FleetTrack BD — Mac setup (বাংলা)

এটা **নতুন project**, আগের Figma Make code লাগবে না। Frontend React+TypeScript; backend Node.js+Express; database PostgreSQL।

1. Node.js 24 LTS এবং Docker Desktop install করো। Docker Desktop চালু রাখবে।
2. এই ZIP extract করে নতুন folder-টি Antigravity বা VS Code-এ open করো।
3. Terminal-এ project root থেকে:

```bash
docker compose up -d
cp api/.env.example api/.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

4. শেষ command-এর output copy করে `api/.env`-এ `JWT_SECRET=` এর পাশে বসাও।
5. এরপর:

```bash
npm install
npm run db:init
npm run db:seed
npm run dev
```

6. Browser-এ `http://localhost:5173` open করো। প্রথমে dealer account, পরে customer account দিয়ে login করো। Demo accounts README-তে আছে।

## Demo order

Dealer Login → Add Customer → Register Vehicle → Record Sale → Customer Login → Book Service → Dealer Confirm/Complete → Customer See Service Record → Emergency Request → Dealer Assign Technician → Update Case → Customer See Notification।

## Important

- `npm install` করতে internet connection লাগবে। এই ZIP-এ `node_modules` নেই।
- `npm run build` ও `npm test` run করে errors check করো।
- আগের Figma repo, `node_modules`, `vite.config.ts`, বা database migrate করে এনো না।
- GitHub-এ নতুন **private** `fleettrack-bd-v2` repo তৈরি করে এই folder push করো। README-তে exact commands আছে।
