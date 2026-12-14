# Personal finance assistant app plan

Dec 13, 2026 · @Muhamed Musheer

## Overview

The app is an Android personal finance assistant. It records every expense with almost no typing, keeps you inside your budget, and uses AI to explain where your money goes and what to do next. It is built first for one user (you), then made ready for the Play Store.

**Main goals**

- Capture 90%+ of spending automatically from bank and UPI messages, with quick manual entry for cash.
- Track money you lent and borrowed, with reminders, so nothing is forgotten.
- Show daily and monthly budget status at a glance on one dashboard.
- Give AI advice based on your real data, not generic tips.
- Keep financial data private: on-device first, encrypted, cloud sync optional.

**Target user:** salaried people, freelancers and small business owners in India who pay mostly by UPI and card, and some cash.

**Name ideas:** Paisa Pilot, Kaasu (Malayalam for money), FinMate, Budgetly AI, MoneyMind.

## Key decision: reading SMS

Reading SMS is allowed on the Play Store only with approval, so the app must have a declaration ready and a fallback that works without SMS. By default, apps that ask for SMS permissions must be the device's default SMS handler ([Google Play policy](https://support.google.com/googleplay/android-developer/answer/16909972)). Google lists "SMS-based money management" (apps that track and manage budgets) as an allowed exception, but it is a temporary exception that you must declare in Play Console and that Google reviews ([permissions declaration](https://support.google.com/googleplay/android-developer/answer/10208820)).

**Plan: use several capture sources, so the app never depends on one.**

| Source | How it works | Play Store risk | When |
| --- | --- | --- | --- |
| SMS reading (READ\_SMS, RECEIVE\_SMS) | Read past bank and UPI SMS on first run, then listen for new ones | Medium: needs the money-management declaration and a demo video | Phase 1 (personal build), declare before public release |
| Notification listener | Read payment notifications from GPay, PhonePe, Paytm and bank apps | Low to medium: user turns it on in settings; explain clearly | Phase 2 |
| Statement import | Upload bank PDF or CSV statements; AI extracts rows | None | Phase 2 |
| Account Aggregator (RBI AA) | User links bank accounts by consent; app gets transactions | None, but needs a licensed AA partner (FIU onboarding) | Phase 4 |
| Manual entry + voice + receipt photo | Quick add, voice note, or scan a bill | None | Phase 1 |

**Rules for the SMS feature**

- Process SMS on the device. Send only the parsed transaction (amount, merchant, date), never the raw message, to the server.
- Read only messages from bank and payment senders (sender IDs like `XX-HDFCBK`, `AD-SBIINB`). Ignore personal chats and OTPs.
- Show a clear permission screen that says what is read and why, and keep the app fully usable if the user says no.

## Core features

These are your 11 requested features, each with what it does and the main parts to build.

1. **Expense tracking from SMS + manual entry**
   - Parse debit, credit, UPI, card and ATM SMS: amount, type, merchant, account last 4 digits, balance, reference number.
   - Detect duplicates (same amount + ref number from SMS and notification).
   - Manual entry in 3 taps: amount, category, done. Also voice entry ("spent 250 on petrol") and receipt photo.
   - Mark transfers between your own accounts so they are not counted as spending.
2. **Borrowed and lent money (IOU ledger)**
   - Record who, amount, date, due date, note, and photo of proof.
   - Partial repayments, running balance per person, settle button.
   - Link a UPI transaction to a loan entry ("this 2,000 transfer to Ajmal is repayment").
   - Share a reminder message by WhatsApp with one tap.
3. **Daily and monthly budget management**
   - Monthly budget per category, and a daily safe-to-spend amount (remaining budget / days left).
   - Rollover option: unused budget moves to next month or to savings.
   - Separate budgets for special events (trip, wedding, festival).
4. **Expense categorisation**
   - Default categories (Food, Fuel, Rent, Shopping, Bills, EMI, Health, Travel, Family, Others) plus custom ones and sub-categories.
   - Auto-categorise by merchant rules first, then AI; the app learns from your corrections.
   - Tags for cross-cutting labels (#office, #trip-goa).
5. **Financial management system**
   - Accounts: bank, cash wallet, credit cards, UPI wallets, with balances.
   - Income tracking (salary, freelance, client payments), EMIs, loans, subscriptions, savings goals.
   - Net worth view: assets minus liabilities.
6. **Expense alerts**
   - Alert at 50%, 80% and 100% of a category budget.
   - Unusual spend alert (a transaction much bigger than your normal for that category).
   - Low balance alert and daily summary notification at night.
7. **Payment reminders**
   - Bills, rent, EMI, credit card due dates, subscriptions, and money people owe you.
   - Auto-detect recurring payments from history and suggest reminders.
   - Remind 3 days before and on the due date; mark paid when the matching SMS arrives.
8. **Dashboard**
   - Today's spend, safe-to-spend, month progress bar, top categories, upcoming bills, IOU totals.
   - Charts: daily trend, category pie, month vs last month.
9. **Financial forecasting**
   - Predict month-end spend and balance from current pace plus known bills.
   - Cash-flow calendar for the next 30 to 90 days.
   - "Can I afford it?" check before a big purchase.
10. **AI financial advice and management**
    - Chat assistant that answers from your own data ("How much did I spend on food in November?").
    - Monthly review with 3 clear actions, savings tips, and budget suggestions.
11. **AI expense analysis**
    - Spending patterns by weekday, time and merchant; subscription leaks; habits that grow month by month.
    - Weekly AI report in simple language (English and Malayalam).

## Extra and futuristic features

These additions make the app stand out from basic trackers. Priority: High = add in early versions, Medium = after launch, Future = long-term.

| Feature | What it does | Priority |
| --- | --- | --- |
| Safe-to-spend number | One number on the home screen: how much you can spend today and still hit your goals | High |
| Subscription detector | Finds repeating charges (Netflix, apps, gym) and shows the yearly cost; one-tap reminder to cancel | High |
| Home-screen widget + quick add | Add an expense from the widget or a notification without opening the app | High |
| Split bills with friends | Split a dinner or trip; each share goes into the IOU ledger automatically | High |
| Savings goals with auto plan | "Save 1 lakh for a bike by June": app says how much per day/week and tracks it | High |
| Malayalam + English UI and voice | Full app and AI chat in Malayalam and English | Medium |
| Receipt and warranty vault | Store bill photos; reminds you before a warranty ends | Medium |
| Tax helper (India) | Tags 80C, 80D and other deductible spends; yearly summary for ITR | Medium |
| Business vs personal mode | Separate profiles for your company spends and home spends; export for your accountant | Medium |
| Family / shared budget | Spouse or family members share one budget with roles | Medium |
| Financial health score | Score from 0 to 100 based on savings rate, debt, emergency fund, bill-on-time rate | Medium |
| Spending challenges | "No food delivery for 7 days" with streaks and badges | Medium |
| Fraud and scam SMS warning | Flags fake "you won" or KYC-update messages and unknown debits | Medium |
| Scenario simulator | "What if I take a 5 lakh loan at 10% for 3 years?" shows the effect on monthly cash flow | Future |
| Proactive AI agent | AI notices problems first: "Your fuel spend is up 40% this month, want a lower budget alert?" | Future |
| Emotion-aware spending insights | Optional mood tag on expenses; finds impulse-buying patterns (late night, weekends) | Future |
| Account Aggregator sync | Bank data by RBI-regulated consent instead of SMS | Future |
| Investment and net-worth tracker | Mutual funds, stocks, gold, FDs in one view | Future |
| Wear OS / smartwatch | Glance at safe-to-spend and add by voice from the watch | Future |
| Offline on-device AI | Small model on the phone for categorising and simple chat, so data never leaves the device | Future |

## Tech stack and architecture

Recommended: React Native for the app (you already know React), with small Kotlin native modules for SMS and notifications, and a Flask backend for AI and sync. The app works offline first; the server is only for AI, backup and sync.

| Layer | Choice | Why |
| --- | --- | --- |
| Mobile app | React Native (Expo with prebuild / dev client) + TypeScript | Your React skills; fast UI work |
| Native modules | Kotlin: SMS BroadcastReceiver, NotificationListenerService, WorkManager jobs | Background capture must be native to work when the app is closed |
| Local database | SQLite via op-sqlite or WatermelonDB, encrypted with SQLCipher | Fast, offline, private |
| State and UI | Zustand + TanStack Query, NativeWind, Victory Native or Skia charts | Simple state, good charts |
| Backend API | Flask (or FastAPI) + PostgreSQL + Redis + Celery for jobs | You know Flask; Python is best for AI and forecasting |
| AI | LLM API (Gemini or Claude) for chat, reports, hard SMS cases; scikit-learn / Prophet for forecasting | LLM for language, classic ML for numbers |
| Auth | Phone OTP or Google sign-in (Firebase Auth), app lock with fingerprint | Easy login, secure access |
| Notifications | Local notifications for alerts and reminders; FCM for server-side nudges | Reminders work offline |
| Hosting | Docker on a VPS or cloud; daily encrypted backups | Fits your DevOps learning |

**How data flows**

1. SMS or notification arrives, the native module checks the sender against a bank list.
2. The on-device parser (regex templates per bank) extracts the transaction. If it cannot, the message is queued for AI parsing.
3. The transaction is saved in the local DB, categorised by rules, and budgets and alerts update at once.
4. In the background, the app syncs transactions (not raw SMS) to the server.
5. The server runs AI categorisation fixes, forecasting and weekly reports, and sends results back.

## Data model

Twelve main tables cover all features. The same schema lives in local SQLite and server PostgreSQL; every row has `id` (UUID), `created_at`, `updated_at`, `deleted_at` and `sync_status` for offline sync.

| Table | Key fields |
| --- | --- |
| users | name, phone, currency, language, monthly\_income, settings |
| accounts | type (bank, cash, card, wallet), name, last4, opening\_balance, current\_balance |
| transactions | account\_id, amount, type (debit, credit, transfer), category\_id, merchant, note, date, source (sms, notification, manual, import, aa), ref\_no, tags, is\_recurring |
| categories | name, icon, colour, parent\_id, type (expense, income) |
| merchant\_rules | pattern, category\_id, created\_by (user, ai) |
| budgets | category\_id (null = overall), period (daily, monthly, event), amount, start, end, rollover |
| people | name, phone, avatar |
| ious | person\_id, direction (lent, borrowed), amount, date, due\_date, status, proof\_photo |
| iou\_payments | iou\_id, amount, date, transaction\_id |
| reminders | title, amount, due\_date, repeat\_rule, linked\_category, status |
| goals | name, target\_amount, target\_date, saved\_amount |
| raw\_messages (device only) | sender, body\_hash, parsed\_ok, transaction\_id — never synced |

## AI design

Use cheap, fast rules first and the LLM only where language understanding is needed. This keeps cost low and most data on the phone.

| AI job | Method | Runs on |
| --- | --- | --- |
| SMS parsing | Regex templates per bank (HDFC, SBI, ICICI, Axis, Federal, Kotak, UPI apps); unknown formats sent to LLM as text with personal data masked, then a new template is saved | Device first, server fallback |
| Categorisation | 1) your merchant rules, 2) built-in merchant list (Swiggy = Food), 3) LLM guess with confidence; low confidence asks you | Device + server |
| Forecasting | Recurring bills + average daily spend by weekday + seasonality (Prophet or simple moving average at first) | Server |
| Anomaly alerts | Compare each transaction with your normal range for that category and merchant (z-score) | Device |
| AI chat assistant | LLM with tool calls: get\_spend(category, period), get\_budget\_status, get\_ious, forecast\_month; answers only from your data | Server |
| Monthly review and advice | LLM reads a summary (totals, changes, goals), not raw transactions; returns 3 actions in English or Malayalam | Server |

**AI safety rules**

- Send summaries, not full transaction lists, to the LLM; mask names, account numbers and phone numbers.
- The assistant explains and suggests; it never moves money or makes investment picks. Show a short "not financial advice" note in AI answers.
- Log prompts and token cost per user so AI cost stays under control.

## Screens and navigation

Five bottom tabs plus a floating "+" button for quick add. Design style: clean cards, dark and light theme, large numbers, green for safe and red for over budget.

| Tab | Screens | Main content |
| --- | --- | --- |
| Home | Dashboard | Safe-to-spend today, month budget bar, recent transactions, upcoming bills, IOU summary, AI tip card |
| Transactions | List, detail, edit, search and filter | Grouped by day; swipe to change category; review queue for unsure items |
| Budgets | Budgets, goals, reminders | Category bars, goal progress, bills calendar |
| People | IOU ledger, person detail | Who owes you, whom you owe, history, share reminder |
| AI | Chat, reports, insights | Ask questions, weekly and monthly reports, forecast chart |

**Other screens:** onboarding (language, income, permissions, first budget), accounts, categories, settings (app lock, backup, export CSV/PDF), notification centre.

**Onboarding flow:** choose language, explain privacy, ask SMS permission (with skip), scan last 3 to 6 months of SMS, confirm accounts found, suggest budgets from that history, done.

## Security and privacy

Financial data needs bank-level care, because user trust decides whether people grant SMS access.

- App lock with fingerprint or PIN; hide amounts option on the home screen.
- Local DB encrypted (SQLCipher); keys in Android Keystore.
- HTTPS only, JWT with short expiry and refresh tokens, rate limiting on the API.
- Raw SMS never leaves the phone; only parsed fields are synced.
- Cloud sync and AI features are opt-in; a full offline mode works without login.
- Export and delete-all-my-data buttons, to follow India's DPDP Act and Play Store data safety rules.
- Never store full card or account numbers, only the last 4 digits.
- Clear privacy policy page and Play Console data safety form before release.

## Roadmap

Build a personal MVP in 6 weeks, use it yourself, then add AI and launch on the Play Store around week 18.

&#91;embedded content: roadmap · 4 phases, 3 gates\]

Each phase starts only after its gate is passed; timings assume one full-time developer using AI coding tools.

## Risks and next steps

| Risk | Effect | Plan |
| --- | --- | --- |
| Google rejects the SMS declaration | No auto-capture on the Play Store version | Notification listener + statement import as backup; personal build can still use SMS |
| Bank SMS formats change | Missed or wrong transactions | Template library updated from the server; AI fallback; "review" queue |
| Wrong categories annoy users | Users stop trusting the app | Learn from each correction; ask when confidence is low |
| AI cost grows with users | Low profit | Rules first, summaries to the LLM, daily token limits per user |
| Users fear sharing financial data | Low install and permission rate | Offline mode, clear privacy screen, no raw SMS upload |

**Next steps**

- [ ] Pick the app name and make a simple logo.
- [ ] Collect 200+ of your own bank and UPI SMS samples (mask numbers) to build parser templates.
- [ ] Set up the React Native project with the Kotlin SMS module and encrypted SQLite.
- [ ] Design 5 main screens in Figma or Claude Design.
- [ ] Build Phase 1 and use it daily for 2 weeks.
