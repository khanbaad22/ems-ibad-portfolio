## Supabase database setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run the files in `supabase/migrations` in timestamp order. This creates the required tables, including employee performance and compensation history, configures authentication profiles and row-level security (RLS) policies, and lets employees securely view their own profile and history.
3. Open `supabase/seed.sql` in your editor, copy its contents, paste them into the Supabase SQL Editor, and click **Run**. Do not enter the filename itself as a query. The script adds sample employees, time-off requests, performance reviews, compensation history, and activity log entries. It also adds fictional review and compensation records for employees without history, while preserving existing records.
4. Disable public sign-ups in Supabase Auth settings. Then create an administrator demo account and an employee demo account under **Authentication → Users**. Use an employee email that matches a seeded employee (for example, `ayesha.khan@example.com`) so the trigger can link the account to that employee. New accounts are assigned the `employee` role by default.
5. Assign the `admin` role to the administrator demo account by running this in the SQL Editor. Replace the email with the administrator account's email:

   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE user_id = (
     SELECT id FROM auth.users WHERE email = 'admin-demo@example.com'
   );
   ```

6. Copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key, and demo account credentials. Add the same values to Vercel before deployment.

Demo credentials are visible in the deployed browser bundle. Use disposable demo
accounts and fictional data only; never reuse these credentials for real employee
accounts.

This Next.js application uses Supabase for authentication and workforce data.

## Getting started

Start the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

Edit `app/page.tsx` to update the dashboard. Changes appear automatically while the development server is running.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to self-host and optimize [Inter](https://rsms.me/inter/), a clear, neutral typeface suited to a workforce-management interface.

## Learn more

For more information about Next.js, see:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

Visit the [Next.js GitHub repository](https://github.com/vercel/next.js) for source code and community contributions.

## Deploy on Vercel

Deploy the application to Vercel using the [Vercel platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme).

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
