# Hostel Manager – Frontend (Next.js 14)

Same code structure as the CRM frontend. Runs on the **CRM backend** (`crm_backend`, hostel module). No demo data: everything is live.

## Run
```bash
npm install
npm run dev        # http://localhost:3003
```
`.env`
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_PASSWORD_KEY=sonacassecretkey@2025   # must match PASSWORD_AES_KEY on the backend
```

## Folder structure (mirrors the CRM)
```
app/
  layout.tsx, page.tsx (login), globals.css
  forgot-password/page.tsx
  lib/
    request/<domain>Request.ts   one file per module: types + API calls (authRequest holds the shared axios instance)
    roles.ts  auth.ts  helpers.ts
  (protected)/
    layout.tsx                   sign-in guard, Sidebar, Header, Footer
    <module>/page.tsx            list page (DataTable, search, filter, export, customize columns)
    <module>/add<x>/page.tsx     add page   -> components/Forms/Create<X>Form.tsx
    <module>/edit<x>/page.tsx    edit page  (?id=...) -> Suspense + components/Forms/Edit<X>Form.tsx
components/
  Sidebar, Header, Footer, Modal, ConfirmDialog, ViewDialog, Spinner, BackButton
  Tablecomponents (DataTable), ListToolbar, ExportModal, ColumnCustomizeDialog, RowActions
  Forms/   one self-contained file per form, like the CRM (nothing shared between them):
           CreateHostelForm / EditHostelForm, CreateUserForm / EditUserForm, CreateStaffForm / EditStaffForm,
           CreateBlockForm / EditBlockForm, CreateRoomForm / EditRoomForm, CreateFeePlanForm / EditFeePlanForm,
           CreateMessPlanForm / EditMessPlanForm, CreateStudentForm / EditStudentForm, AddStudentFromCrmForm
  *Dialog.tsx   workflow dialogs (allocate/transfer/vacate, collect payment, leave decision, ...)
```

## Pages
| Menu | Route | Add / edit |
|---|---|---|
| Dashboard | `/dashboard` | |
| Students | `/students` | `/students/addstudent` (tabs: From the CRM / Add by hand), `/students/editstudent?id=` |
| Rooms & Beds | `/floor-map`, `/blocks`, `/rooms` | `/blocks/addblock`, `/rooms/addroom` (+ edit) |
| Allocation | `/allocation` | dialogs |
| Fees | `/fees` (invoices), `/payments`, `/fee-plans` | `/fee-plans/addfeeplan` (+ edit) |
| Reports | `/reports` | Excel / CSV / PDF export |
| Attendance, Leave Requests, Guest Register | `/attendance`, `/leaves`, `/guests` | dialogs |
| Mess | `/mess` (daily counts), `/mess-plans` | `/mess-plans/addmessplan` (+ edit) |
| Hostels, Users, Staff | `/hostels`, `/users`, `/staff` | `add…` / `edit…` pages |

## Who can do what
There are only three roles (`app/lib/roles.ts`). The backend enforces the same on every write.
| Role | Can open |
|---|---|
| **Super admin** | Everything. Picks the hostel in the top bar. Adds hostels and every kind of login. |
| **Admin** | Everything in their own hostel except Hostels. Adds, edits and removes users (role `user`) for their hostel. |
| **User** | The working pages only: Dashboard, Students, Rooms & Beds, Allocation, Fees, Reports, Attendance, Leaves, Mess, Guests. No Hostels, Users or Staff. |

## Hostels, students and the super admin
- Everything belongs to a hostel. Admins and users are tied to their own hostel by the server.
- **Students**: *Add student* has two tabs. **From the CRM**: pick college and program (or search by name / phone / ID) and add. **Add by hand**: college and program come from the CRM lists (typed by hand if the college has none), plus gender, phone, guardian and address. CRM students keep name, phone, college and program locked when edited.
- **Allocation**: boys' blocks take boys only, girls' blocks girls only; a bed holds one student and a student holds one bed.
- Admins and users land on `/students` after sign in; the super admin lands on `/hostels`.

## Notes
- Edit pages load the record by finding it in the module's list (no `GET /:id` needed on the backend).
- Lists load fully and are searched / paged in the browser (10 per page).
- First login: create a super admin from the backend folder: `npm run seed:superadmin -- "you@college.edu" "YourPassword" "First" "Last"`.
- Forgot password: email -> 6-digit code (10 minutes) -> new password.
- Students, rooms, allocation, fees, attendance, leaves, mess, guests and staff call `/api/hostel/*`; they show a load error until those backend modules exist.
