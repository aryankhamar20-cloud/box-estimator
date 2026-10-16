(function (root) {
  'use strict';
  /* Info tips, part C: Users, Companies, Company Profile, App Settings, sign-in, name menu, filters, Activity log, export/backup. See js/info.js. */
  if (!root.Info) return;
  var Info = root.Info;

  /* Workaround until js/info.js reads the page name itself: the app declares  let PAGE  (a global lexical binding, NOT a window property), so
     info.js's  root.PAGE  is undefined and no "page|text" key could ever win. This getter only mirrors the value; it changes nothing else.
     (Proper fix in js/info.js: currentPage() { return typeof PAGE === 'string' ? PAGE : ''; } .) */
  if (root.document && !Object.prototype.hasOwnProperty.call(root, 'PAGE')) {
    try { Object.defineProperty(root, 'PAGE', { configurable: true, get: function () { return typeof PAGE === 'string' ? PAGE : ''; } }); } catch (e) { /* the page keys then fall back to the plain keys */ }
  }

  /* label-like elements of these screens that the shared selector list does not know:
     page titles, card titles, App Settings row titles, the Filters / Group By / Sort By headings of the search bar, the forced-password title,
     the command palette section heading, the menu section heading, the role line of the name menu and the status badges / tags of the Users and Companies lists */
  if (typeof Info.addSelectors === 'function') Info.addSelectors('.pgt, .card-hdr-title, .appl-row-t, .osb-dd-title, .sl-title, .cmd-section, .o-dd-hdr, .um-role, #srv-users .badge, #srv-users .tag, .company-card .tag');

  /* Two labels have the same visible text as a label on another screen but another meaning. They get an explicit key (data-info) when they appear. */
  var STAMPS = { 'label[for="sl-email"]': 'sign-in email', 'label[for="cof-name"]': 'company switcher name' };
  function stamp() {
    var d = root.document; if (!d) return;
    Object.keys(STAMPS).forEach(function (sel) {
      var el = d.querySelector(sel);
      if (el && !el.hasAttribute('data-info')) el.setAttribute('data-info', STAMPS[sel]);
    });
  }
  if (root.document && root.MutationObserver) {
    var start = function () { stamp(); new root.MutationObserver(stamp).observe(root.document.body, { childList: true, subtree: true }); };
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start); else start();
  }

  var ROLE_ADMIN = 'Administrator: can do everything, including Users, Companies, Company Profile and App Settings. An administrator can open every company.';
  var ROLE_MANAGER = 'Manager: makes quotes and sees cost prices and markup, edits prices, products and templates, and opens Invoices and Purchase. Cannot manage users, companies or settings.';
  var ROLE_USER = 'User: makes and sends quotes and sees customers, but never sees cost prices or markup. Cannot open Invoices, Purchase or the price pages. Discount is limited by the company.';

  Info.add({
    /* ---------- sign-in screen and forced new password ---------- */
    'sign-in email': 'The email address your administrator registered for you. It is also your login for MySolar 360.',
    'password': 'Your own password. Use Show to check what you typed. If you forgot it, ask your administrator to reset it. You are signed out after 12 hours, or 120 minutes without use.',
    'choose a new password': 'Your administrator gave you a temporary password. Choose your own now: at least 8 characters. You cannot use the system until you do.',
    'temporary password': 'The password your administrator gave you. You only need it once, to prove it is you.',
    'users|temporary password': 'The first password you give the person. Use Generate for a strong one. At least 8 characters. They must replace it when they first sign in.',

    /* ---------- name menu and Change password ---------- */
    'change password': 'Change the password you sign in with. It is the same password as MySolar 360, so it changes there too.',
    'current password': 'The password you use now. We ask for it so nobody can change your password while you are away from the screen.',
    'new password': 'Your new password: 8 to 72 characters, different from the current one. Pick something you use nowhere else.',
    'repeat new password': 'Type the new password again to be sure there is no typing mistake.',
    'admin': ROLE_ADMIN,
    'manager': ROLE_MANAGER,
    'user': ROLE_USER,
    'access': 'Pages about people and companies. Only administrators see Users and Companies.',

    /* ---------- Users page ---------- */
    'user management': 'The people who can sign in to Box Estimator. Only administrators can open this page and change roles, companies and passwords.',
    'users|name': 'The person\'s full name, shown in lists, in the name menu and in the activity log.',
    'users|email': 'The login of the person. It cannot be changed here. A person with a MySolar 360 login keeps the same email and password.',
    'users|role': 'What the person may do: Admin (everything), Manager (no users or companies) or User (view and quote only). You cannot change your own role.',
    'users|companies': 'The companies this person may open. Admins can open all of them. Everyone else sees only the ticked ones, and at least one is needed.',
    'users|status': 'Active people can sign in. Deactivated people cannot, but their quotes and history stay. Invited means the person has not signed in yet.',
    'users|last sign-in': 'When the person last signed in, or Never. Shown only when the server gives this information.',
    'users|active': 'This person can sign in and work.',
    'users|deactivated': 'This person cannot sign in. Their quotes and history stay. An administrator can reactivate them at any time.',
    'users|invited': 'The account exists but the person has not signed in yet.',
    'users|you': 'This is your own account. You cannot change your own role or deactivate yourself.',
    'users|all companies': 'Administrators can open every company, so no list is kept for them.',
    'add user': 'Create a login for a new person: email, name, role, companies and a temporary password. If the email already has a MySolar 360 login, that password is kept.',
    'edit user': 'Change a person\'s name, role and companies, reset their password or deactivate them. Users are never deleted.',
    'users|account': 'Reset password gives the person a new temporary password. Deactivate stops them from signing in; their quotes and history stay.',
    'reset password': 'Give the person a new temporary password, shown to you once. They must replace it when they sign in. It also changes their MySolar 360 password.',
    'users|new password': 'The new temporary password for this person. Use Generate for a strong one. At least 8 characters. You will see it once after saving.',
    'user created': 'The person can now sign in. The temporary password is shown only now and is not saved anywhere, so pass it on privately.',
    'password reset': 'The new temporary password is shown only now and is not saved anywhere, so pass it on privately.',

    /* ---------- Companies page ---------- */
    'companies|companies': 'Each company has its own quotes, customers, invoices, prices, templates and profile. Only administrators add, rename, archive or restore companies.',
    'companies|current': 'This is the company you are working in now.',
    'add company': 'Create a new, empty company with its own customers, prices and settings. Switch to it afterwards to fill in its profile, then give people access on Users.',
    'rename company': 'Change the short name of the company in the switcher and the Companies list. The name on printed quotes is set in Company Profile.',
    'company switcher name': 'The short name shown in the company switcher and the Companies list. The name printed on quotes is set in Company Profile.',

    /* ---------- Company Profile ---------- */
    'company profile': 'The details of your company that print on quotes, invoices and purchase orders. Only administrators can change them. Press Save Profile to keep your changes.',
    'company identity': 'Name, tagline and tax number that appear at the top of every printed document.',
    'contact details': 'Address, phone, email and website printed under your company name.',
    'bank & payment': 'Bank details printed at the bottom of quotes so customers know where to pay.',
    'quotation defaults': 'Starting values for every new quote. A person can still change them on the quote itself.',
    'company logo': 'The picture printed in the header of quotes. Choose where it sits and see the result in the preview.',
    'quotation header preview': 'How the top of a printed quote will look with your name, tagline, phone, website and logo.',
    'documents, limits and tax identity': 'Number prefixes, payment time, the discount limit for role User, the default GST choice and your tax identity. Saved with Save Profile.',
    'profile|company name': 'Your company\'s legal name, printed at the top of every document. Required, up to 80 characters.',
    'tagline / slogan': 'A short line printed under your company name, for example what you sell. Optional.',
    'profile|gstin': 'Your 15-character GST number, for example 24AAAAA0000A1Z5. Printed on documents. It is checked when you save.',
    'full address *': 'Street, city, state and PIN, printed in the document header. Required.',
    'phone / mobile *': 'The number customers call. Printed in the header. Required.',
    'profile|email': 'The email address printed on documents, for example info@yourcompany.com. It is checked when you save.',
    'profile|website': 'Your website, printed in the header. Optional.',
    'bank name': 'The name of your bank and branch, printed with the payment details on quotes.',
    'account no. / upi': 'Your bank account number (or UPI), printed on the quote footer. Customers use it to pay.',
    'ifsc code': 'The IFSC code of your bank branch, printed with your account number.',
    'city / location': 'The city (and state) of your business, for example Ahmedabad, Gujarat.',
    'upi id': 'Your UPI address for payments, for example name@bank. Printed with the bank details. Optional.',
    'default markup % (on cost)': 'The profit percentage added on top of cost for new quotes. 0 to 99. It is not shown to role User. A quote can use its own markup.',
    'quote prefix': 'Letters in front of the quote number, for example Q gives Q-0001. 1 to 8 letters or digits, a hyphen only inside. Numbers never repeat and never restart.',
    'payment terms': 'The payment text put on new quotes, for example 70% advance and 30% before dispatch. Can be changed on each quote.',
    'delivery timeline': 'The delivery time put on new quotes, for example 7-8 working days. Can be changed on each quote.',
    'quote validity (days)': 'How many days a new quote stays valid, from 1 to 3650. After that the quote is shown as expired.',
    'default note on quotation': 'A standing note printed on new quotes, for example about transport or warranty. Can be changed on each quote.',
    'invoice prefix': 'Letters in front of invoice numbers, for example INV gives INV/2026-27/0001. The count restarts every financial year, 1 April to 31 March.',
    'purchase order prefix': 'Letters in front of purchase order numbers, for example PO gives PO/2026-27/0001. The count restarts every financial year.',
    'invoice due in (days)': 'How many days after the invoice date payment is due, from 0 to 365. Used to find late invoices.',
    'discount limit for users %': 'The largest discount a person with role User may give on a quote. 0 means none. Managers and administrators have no limit.',
    'gst is ticked by default on new quotes': 'When on, new quotes start with GST added. The person can still untick it on the quote.',
    'profile|pan': 'Your 10-character PAN, for example AAAAA0000A. Optional. It is checked when you save.',
    'profile|state': 'Your state, for example Gujarat. Used with the address on documents.',
    'profile|pin code': 'The postal PIN code of your business address.',
    'upload logo (png, jpg, webp; svg is converted)': 'Your logo for the print header. PNG, JPG or WebP (an SVG is converted). Over 3 MB is refused. It is shrunk to fit 400 by 200 pixels.',
    'click to choose file or drag & drop': 'Click to pick a picture, or drop one here. It is shrunk to fit 400 by 200 pixels. Over 3 MB is refused.',
    'logo position in print header': 'Where the logo sits in the header of printed documents: left, centre or right of your company name.',
    'profile|left': 'Logo on the left, company name next to it.',
    'profile|center': 'Logo in the middle, company name below it.',
    'profile|right': 'Logo on the right, company name on the left.',

    /* ---------- App Settings ---------- */
    'app behaviour': 'How the program behaves for everyone in this company.',
    'quote defaults': 'Starting values for new quotes. Only administrators can change them.',
    'display and formatting': 'How dates and messages are shown on screen and on prints.',
    'settings|export': 'How files you download (CSV) are written.',
    'data and backup': 'Backups and exports of your data. Only administrators can use them.',
    'confirm before delete': 'When on, the program asks "are you sure" before deleting masters such as brands, products or customers.',
    'auto-save interval': 'Every how many seconds your unsaved quote is saved as a draft (30 to 600). If you close the page by mistake, the draft can be restored.',
    'gst rate %': 'The GST percentage added when "Add GST" is ticked on a quote or invoice. A saved quote keeps the rate it was saved with.',
    'default discount %': 'The discount percentage already filled in on new quotes, from 0 to 50. Can be changed on each quote.',
    'date format': 'How dates look on screens, quotes, invoices and prints. Exported files keep the ISO format (year-month-day).',
    'toast duration': 'How long the small message boxes stay on screen after an action.',
    'csv separator': 'The character between values in downloaded CSV files. Choose semicolon if Excel puts everything in one column.',
    'browser storage used': 'How much of this browser\'s space (about 5 MB) is used. Large customer documents take most of it. Export a backup before it fills up.',
    'export all data (json)': 'Download one backup file with all data of this company. Keep it somewhere safe.',
    'import backup (json)': 'Replaces ALL data of this company with a backup file, after a full check. Nothing changes if the file has a problem.',
    'backup and restore': 'The server copies the database and stored files every night. You can also download your own copy below.',
    'export lists (csv)': 'Download lists such as customers, quotes and invoices as CSV files for Excel. They include cost columns, so keep them private.',
    'company backup': 'One file with everything of this company. Keep it somewhere safe: it holds cost prices and customer details.',
    'full company backup (json)': 'A copy of all company data for checking or restoring. Files such as the logo are listed, not included: the server backup copies them.',
    'files list': 'Which logo and customer documents exist, with size and checksum. No file contents.',
    'masters csv': 'Load products, brands, prices and BOM templates from Excel or CSV. The whole file is checked first; errors name the row.',
    'settings|customers': 'Download all customers as a CSV file.',
    'settings|quotes': 'Download all quotes as a CSV file. Lines CSV gives one row per quote line.',
    'settings|invoices': 'Download all invoices as a CSV file. Payments CSV gives one row per payment.',
    'settings|purchase orders': 'Download all purchase orders as a CSV file. Lines CSV gives one row per item.',
    'settings|masters': 'Download brands, products, prices, pricelists and BOM templates as CSV files.',
    'settings|activity log': 'Download the activity log as a CSV file.',
    'settings|people': 'Download the list of users and their roles as a CSV file. Only administrators.',
    'settings|brands': 'Brands: get a blank template, export the current list, or import a CSV file.',
    'settings|products': 'Products: get a blank template, export the current list, or import a CSV file.',
    'settings|prices (matrix)': 'The price matrix (product by brand): get a blank template, export it, or import a CSV file.',
    'settings|bom templates': 'BOM templates: get a blank template, export the current list, or import a CSV file.',

    /* ---------- Activity log, help and search ---------- */
    'activity log': 'Recent actions in this company: quotes, invoices, purchase orders and changes to prices, with who and when. Administrators see all, managers see business events.',
    'how to use — my solar box estimator': 'A short guide to setting up prices, making a quote and following it through to the invoice.',
    'keyboard shortcuts': 'Keys that save time, for example Ctrl+K to search and N for a new estimate.',
    'quick reference': 'A one-page reminder of what each part of the program does.',
    'quick actions': 'Type to find a page or action, or a quote number. Choose with the arrow keys and Enter. You only see what your role may use.',
    'filters': 'Narrow the list to what you need, for example by status. Pick one or more; remove a filter with its x.',
    'group by': 'Put the rows of the list into groups, for example by customer or by status.',
    'sort by': 'Choose the order of the list. Pick the same entry again to turn the order around.'
  });
})(typeof window !== 'undefined' ? window : this);
