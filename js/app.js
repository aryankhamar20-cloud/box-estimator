'use strict';
// ── SVG ICON SYSTEM ─────────────────────────────────────────────────────────
var _ICONS = {"grid": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><rect x=\"2\" y=\"2\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"12\" y=\"2\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"2\" y=\"12\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"12\" y=\"12\" width=\"6\" height=\"6\" rx=\"1\"/></svg>", "dashboard": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 10a8 8 0 1 1 16 0\" stroke-linecap=\"round\"/><path d=\"M10 10 7 7\" stroke-linecap=\"round\"/><circle cx=\"10\" cy=\"10\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/></svg>", "plus": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M10 3v14M3 10h14\"/></svg>", "doc": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 2h7l4 4v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/><path d=\"M12 2v4h4M7 10h6M7 13h4\" stroke-linecap=\"round\"/></svg>", "people": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"7.5\" cy=\"6\" r=\"2.5\"/><path d=\"M2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5\" stroke-linecap=\"round\"/><circle cx=\"14.5\" cy=\"6\" r=\"2\" opacity=\".6\"/><path d=\"M14.5 11c2.5.3 4 2 4 4.5\" stroke-linecap=\"round\" opacity=\".6\"/></svg>", "receipt": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M4 2h12v16l-2-1.5L12 18l-2-1.5L8 18l-2-1.5L4 18z\" stroke-linejoin=\"round\"/><path d=\"M7 7h6M7 10h6M7 13h4\" stroke-linecap=\"round\"/></svg>", "cart": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M1 1h2l2.5 9h9l2-6H6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"8\" cy=\"16.5\" r=\"1.5\"/><circle cx=\"15\" cy=\"16.5\" r=\"1.5\"/></svg>", "person": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"6\" r=\"3.5\"/><path d=\"M3 18c0-3.9 3.1-7 7-7s7 3.1 7 7\" stroke-linecap=\"round\"/></svg>", "building": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"3\" y=\"3\" width=\"14\" height=\"15\" rx=\"1\"/><path d=\"M8 18v-5h4v5M7 7h2M11 7h2M7 11h2M11 11h2\" stroke-linecap=\"round\"/></svg>", "tag": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 2h6l9 9a2 2 0 0 1 0 2.83l-3.17 3.17a2 2 0 0 1-2.83 0L2 8z\" stroke-linejoin=\"round\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/></svg>", "cube": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L18 6v8L10 18 2 14V6z\" stroke-linejoin=\"round\"/><path d=\"M10 2v16M2 6l8 4 8-4\" stroke-linecap=\"round\"/></svg>", "list": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 5h14M3 10h14M3 15h10\"/></svg>", "gear": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"2.5\"/><path d=\"M10 1v3M10 16v3M1 10h3M16 10h3M3.2 3.2l2.1 2.1M14.7 14.7l2.1 2.1M3.2 16.8l2.1-2.1M14.7 5.3l2.1-2.1\" stroke-linecap=\"round\"/></svg>", "moon": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M17 13A7 7 0 0 1 7 3a7.5 7.5 0 1 0 10 10z\" stroke-linejoin=\"round\"/></svg>", "sun": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"3.5\"/><path d=\"M10 1v2.5M10 16.5V19M1 10h2.5M16.5 10H19M3.2 3.2l1.8 1.8M15 15l1.8 1.8M3.2 16.8l1.8-1.8M15 5l1.8-1.8\" stroke-linecap=\"round\"/></svg>", "bookmark": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 2h10a1 1 0 0 1 1 1v14l-6-3-6 3V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/></svg>", "clock": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M10 6v4l2.5 2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "search": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8.5\" cy=\"8.5\" r=\"5.5\"/><path d=\"M13.5 13.5L18 18\" stroke-linecap=\"round\"/></svg>", "command": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M6 6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z\"/><path d=\"M4 10a2 2 0 1 1 2-2M16 10a2 2 0 1 0-2-2M4 10a2 2 0 1 0 2 2M16 10a2 2 0 1 1-2 2\" stroke-linecap=\"round\"/></svg>", "close": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M4 4l12 12M16 4L4 16\"/></svg>", "chevdown": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M4 7l6 6 6-6\"/></svg>", "chevright": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M7 4l6 6-6 6\"/></svg>", "chevleft": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M13 4L7 10l6 6\"/></svg>", "menu": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 5h16M2 10h16M2 15h16\"/></svg>", "collapse": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 5h16M2 10h10M2 15h16\"/></svg>", "check": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M3 10l5 5 9-9\"/></svg>", "download": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M10 3v10M6 9l4 4 4-4M3 16h14\"/></svg>", "upload": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M10 13V3M6 7l4-4 4 4M3 16h14\"/></svg>", "print": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 7V3h10v4\" stroke-linejoin=\"round\"/><path d=\"M5 13H2V8h16v5h-3\" stroke-linejoin=\"round\"/><path d=\"M5 13h10v4H5z\" stroke-linejoin=\"round\"/><circle cx=\"15\" cy=\"10.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/></svg>", "share": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"4\" cy=\"10\" r=\"2.5\"/><circle cx=\"16\" cy=\"4\" r=\"2.5\"/><circle cx=\"16\" cy=\"16\" r=\"2.5\"/><path d=\"M6 9l8-4M6 11l8 4\" stroke-linecap=\"round\"/></svg>", "edit": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 17l4-1 9-9a2 2 0 0 0-3-3L4 13z\" stroke-linejoin=\"round\"/></svg>", "trash": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 6h14M8 6V3h4v3M6 6l1 11h6l1-11\" stroke-linejoin=\"round\"/></svg>", "copy": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"7\" y=\"7\" width=\"10\" height=\"11\" rx=\"1\"/><path d=\"M3 13V3h10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "eye": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M1 10s3-7 9-7 9 7 9 7-3 7-9 7-9-7-9-7z\" stroke-linejoin=\"round\"/><circle cx=\"10\" cy=\"10\" r=\"2.5\"/></svg>", "star": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2l2.4 5H18l-4.5 3.3 1.7 5.2L10 12l-5.2 3.5 1.7-5.2L2 7h5.6z\" stroke-linejoin=\"round\"/></svg>", "warning": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L1 17h18z\" stroke-linejoin=\"round\"/><path d=\"M10 8v4M10 14.5v1\" stroke-linecap=\"round\"/></svg>", "info": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M10 9v5M10 6.5v.5\" stroke-linecap=\"round\"/></svg>", "logout": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M13 10H3M10 6l4 4-4 4\"/><path d=\"M8 4H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4\" stroke-linejoin=\"round\"/></svg>", "refresh": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 10a8 8 0 0 1 13.7-5.7L18 7M18 10a8 8 0 0 1-13.7 5.7L2 13M2 7h4M14 13h4\"/></svg>", "activity": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M1 10h3l2-7 3 14 3-10 2 3h5\"/></svg>", "help": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M7.5 7.5a2.5 2.5 0 0 1 5 0c0 2-2.5 2.5-2.5 4\" stroke-linecap=\"round\"/><path d=\"M10 15v.5\" stroke-linecap=\"round\"/></svg>", "note": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M3 3h14v10l-4 4H3z\" stroke-linejoin=\"round\"/><path d=\"M7 8h6M7 11h4\" stroke-linecap=\"round\"/></svg>", "chart": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 17h16M5 17V9M9 17V5M13 17v-7M17 17v-3\"/></svg>", "filter": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 4h16l-6 7v5l-4-2V11z\"/></svg>", "sort": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 5h14M3 10h10M3 15h6\"/></svg>", "switch": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M4 7h12M4 7l3-3M4 7l3 3M16 13H4M16 13l-3-3M16 13l-3 3\"/></svg>", "key": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"7\" cy=\"8\" r=\"4\"/><path d=\"M10.5 10.5l7 7M14 14l2-2\" stroke-linecap=\"round\"/></svg>", "lock": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"4\" y=\"9\" width=\"12\" height=\"9\" rx=\"1\"/><path d=\"M7 9V6a3 3 0 0 1 6 0v3\" stroke-linecap=\"round\"/></svg>", "attach": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M16.5 9.5l-7 7A5 5 0 0 1 2.5 9.5l8.5-8.5A3 3 0 0 1 15 5.1l-7 7A1 1 0 0 1 6.6 10.7l6-6\"/></svg>", "rupee": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M6 4h8M6 8h8M6 8c0 4 8 8 8 8M6 8l7 8\"/></svg>", "percent": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><circle cx=\"6\" cy=\"6\" r=\"2.5\"/><circle cx=\"14\" cy=\"14\" r=\"2.5\"/><path d=\"M4 16L16 4\"/></svg>", "box": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L18 6v8L10 18 2 14V6z\" stroke-linejoin=\"round\"/><path d=\"M10 2v16M2 6l8 4 8-4\" stroke-linecap=\"round\"/></svg>", "template": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"2\" width=\"16\" height=\"4\" rx=\"1\"/><rect x=\"2\" y=\"10\" width=\"7\" height=\"8\" rx=\"1\"/><rect x=\"11\" y=\"10\" width=\"7\" height=\"4\" rx=\"1\"/></svg>", "kanban": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"1\" y=\"2\" width=\"5\" height=\"14\" rx=\"1\"/><rect x=\"8\" y=\"2\" width=\"5\" height=\"9\" rx=\"1\"/><rect x=\"15\" y=\"2\" width=\"4\" height=\"11\" rx=\"1\"/></svg>", "undo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 8H13a5 5 0 0 1 0 10H7\"/><path d=\"M3 8l3-3M3 8l3 3\"/></svg>", "redo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M17 8H7a5 5 0 0 0 0 10h6\"/><path d=\"M17 8l-3-3M17 8l-3 3\"/></svg>", "save": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M4 2h10l4 4v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/><rect x=\"7\" y=\"2\" width=\"6\" height=\"5\" rx=\".5\"/><rect x=\"4\" y=\"12\" width=\"12\" height=\"6\" rx=\"1\"/></svg>", "solar": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"3.5\"/><path d=\"M10 1v2M10 17v2M1 10h2M17 10h2M3.3 3.3l1.4 1.4M15.3 15.3l1.4 1.4M3.3 16.7l1.4-1.4M15.3 4.7l1.4-1.4\" stroke-linecap=\"round\"/></svg>", "bolt": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M11 2L4 11h6l-1 7 7-9h-6z\"/></svg>", "email": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"4\" width=\"16\" height=\"12\" rx=\"1\"/><path d=\"M2 4l8 7 8-7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "expand": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 12v5h5M17 8V3h-5M3 12l6-6M17 8l-6 6\"/></svg>"};
function icon(name, cls) {
  var s = _ICONS[name];
  if (!s) return '<svg viewBox="0 0 20 20" width="16" height="16"></svg>';
  if (cls) s = s.replace('<svg ', '<svg class="' + cls + '" ');
  return s;
}

'use strict';


// ── COMPANIES MANAGEMENT PAGE ──────────────────────────────────────
function rManageCompanies() {
  if(!_userCan('manage_users')) return '<div class="fin"><div class="empty-state"><div class="empty-state-title">Admin access required</div></div></div>';
  var cards=COMPANIES.map(function(c){
    var isA=c.id===CURRENT_COMPANY_ID && !c.archived;
    var ini=SafeUI.initials(c.name);
    return '<div class="company-card'+(isA?' active':'')+'" data-cid="'+esc(c.id)+'"'+(c.archived?' style="opacity:.6"':'')+'>'
      +'<div class="company-avatar">'+esc(ini)+'</div>'
      +'<div style="flex:1;min-width:0">'
        +'<div class="fw7 tx-md">'+esc(c.name)+'</div>'
        +'<div style="font-size:12px;color:var(--o-text-muted);margin-top:2px">'+esc(c.tagline||'')+(c.gstin?' &middot; GST: '+esc(c.gstin):'')+(c.archived?' &middot; <b>archived</b>':'')+'</div>'
      +'</div>'
      +'<div class="act-btns">'
        +(c.archived?'<button class="sm bA" data-cid="'+esc(c.id)+'" onclick="restoreCompany(this.dataset.cid)">Restore</button>':(isA?'<span class="tag" style="background:var(--Alt);color:var(--A);border:1px solid var(--Amd)">Active</span>':'<button class="sm" data-cid="'+esc(c.id)+'" onclick="switchCompany(this.dataset.cid)">Switch</button>'))
        +'<button class="sm" data-cid="'+esc(c.id)+'" onclick="openEditCompany(this.dataset.cid)">Edit</button>'
        +(!c.archived&&activeCompanies().length>1?'<button class="sm btn-danger" style="font-size:11px" data-cid="'+esc(c.id)+'" onclick="removeCompany(this.dataset.cid)">Archive</button>':'')
      +'</div></div>';
  }).join('');
  return '<div class="fin">'
    +'<div class="flex ic jb mb4">'
      +'<div><div class="pgt">&#127962; Companies</div><div class="pgt-sub">'+activeCompanies().length+' compan'+(activeCompanies().length===1?'y':'ies')+' &middot; completely isolated data per company</div></div>'
      +'<button class="bA" onclick="openAddCompanyForm()">+ Add Company</button>'
    +'</div>'
    +'<div style="margin-bottom:16px">'+cards+'</div>'
    +'<div class="card" style="padding:14px 16px;background:var(--Alt);border-color:var(--Amd);margin-bottom:16px">'
      +'<div style="font-weight:600;font-size:13px;color:var(--A);margin-bottom:5px">&#x1F512; Complete Data Isolation</div>'
      +'<div style="font-size:12.5px;color:var(--t2)">Each company has separate: Quotations &bull; Customers &bull; Invoices &bull; Purchase Lists &bull; Price Matrix &bull; BOM Templates &bull; Company Profile &bull; Draft saves</div>'
    +'</div>'
    +'</div>';
}
function openAddCompanyForm() { _openCompanyModal(null); }
function openEditCompany(cid) { var c=COMPANIES.find(function(x){return x.id===cid;})||null; _openCompanyModal(c); }
function _openCompanyModal(c) {
  if(!_userCan('delete_company')){ toast('Only an admin can add or edit companies.','warning'); return; }   // checked here as well as in the page: the function can be called from anywhere
  openMo('co-mo', c?'Edit Company':'Add Company',
    '<div class="mo-field-group">'
    +'<div class="mo-section-hdr">Company Information</div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Company Name</span><div class="mo-field-val"><input id="cof-name" class="finp" value="'+(c?esc(c.name):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Tagline</span><div class="mo-field-val"><input id="cof-tagline" class="finp" value="'+(c?esc(c.tagline||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Address</span><div class="mo-field-val"><input id="cof-address" class="finp" value="'+(c?esc(c.address||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Phone</span><div class="mo-field-val"><input id="cof-phone" class="finp" value="'+(c?esc(c.phone||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Email</span><div class="mo-field-val"><input id="cof-email" class="finp" type="email" value="'+(c?esc(c.email||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">GSTIN</span><div class="mo-field-val"><input id="cof-gstin" class="finp" placeholder="22AAAAA0000A1Z5" value="'+(c?esc(c.gstin||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Website</span><div class="mo-field-val"><input id="cof-web" class="finp" value="'+(c?esc(c.website||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Quote Prefix</span><div class="mo-field-val"><input id="cof-qpfx" class="finp" style="width:80px" maxlength="4" value="'+(c?esc(c.quotePrefx||'Q'):'Q')+'"></div></div>'
    +'</div>',
    function(){
      if(!_userCan('delete_company')){ toast('Only an admin can add or edit companies.','warning'); return; }
      var name=(document.getElementById('cof-name')||{}).value||'';
      if(!name.trim()){toast('Company name required','warning');return;}
      var obj={name:name.trim(),tagline:(document.getElementById('cof-tagline')||{}).value||'',address:(document.getElementById('cof-address')||{}).value||'',phone:(document.getElementById('cof-phone')||{}).value||'',email:(document.getElementById('cof-email')||{}).value||'',gstin:(document.getElementById('cof-gstin')||{}).value||'',website:(document.getElementById('cof-web')||{}).value||'',quotePrefx:(document.getElementById('cof-qpfx')||{}).value||'Q'};
      var isNew=!c, before=c?JSON.stringify(c):'', isCur=!!c && c.id===CURRENT_COMPANY_ID;
      if(c){Object.assign(c,obj);}
      else{COMPANIES.push(Object.assign({id:SU.uuid(),logoData:''},obj));}
      if(!_saveCompanies()){            // storage refused: undo, keep the dialog open
        if(isNew) COMPANIES.pop(); else { var old=Safe.parseJSON(before,null); if(old){ Object.keys(c).forEach(function(k){delete c[k];}); Object.assign(c,old); } }
        return;
      }
      if(isCur){ Object.assign(CO,obj); persistCO(); }   // COMPANIES is the source of truth for these fields; the company profile blob follows it
      _updateHeaderUser();
      closeMo(); go('companies'); toast('Company saved.','success');
    }
  );
}

// ── MULTI-COMPANY + MULTI-USER SYSTEM ─────────────────────────────
var COMPANIES = [];
var USERS     = [];
var CURRENT_COMPANY_ID = '';
var CURRENT_USER       = null;

function _ckey(key) {
  var k = CURRENT_COMPANY_ID ? ('ms_c'+CURRENT_COMPANY_ID+'_'+key) : ('ms_'+key);
  /* the unsaved-estimate slot is per company AND per user: the next person to log in never sees someone else's work (QA 2, Q2-L10) */
  if (key === 'draft' && CURRENT_USER && CURRENT_USER.id) k += '_u' + CURRENT_USER.id;
  return k;
}
function activeCompanies() { return COMPANIES.filter(function(c){return !c.archived;}); }
function _isDevHost() { var h=location.hostname; return (h==='127.0.0.1'||h==='localhost') && !!window.DEV_SEED; }
function _saveCompanies() { return lsWrite('ms_companies', JSON.stringify(COMPANIES), 'the company list'); }
function _loadCompanies() {
  var res = readJSONKey('ms_companies');
  if (res.ok && Array.isArray(res.value)) COMPANIES = res.value.filter(function(c){ return c && typeof c==='object' && SU.isSafeId(c.id) && c.name; });
  if (!COMPANIES.length) {
    COMPANIES = [{id:'c1',name:CO.name||'MY SOLAR',tagline:CO.tagline||'',address:CO.address||'',phone:CO.phone||'',email:CO.email||'',gstin:CO.gstin||'',logoData:CO.logoData||''}];
    _saveCompanies();
  }
  var act = activeCompanies();
  if (!act.length) { COMPANIES[0].archived = false; act = [COMPANIES[0]]; _saveCompanies(); }
  if (!CURRENT_COMPANY_ID || !act.some(function(c){return c.id===CURRENT_COMPANY_ID;})) CURRENT_COMPANY_ID = act[0].id;
}
function _saveUsers() { return lsWrite('ms_users', JSON.stringify(USERS), 'the user list'); }
/* Why USERS looks the way it does:  absent = ms_users was never written (first run) | ok | empty = the list exists but holds
   no usable user | bad = unparsable / not a list / storage unreadable.  Only "absent" may show the create-administrator form. */
var _usersState = 'absent';
function _loadUsers() {
  var raw = null;
  try { raw = localStorage.getItem('ms_users'); } catch (e) { _usersState = 'bad'; USERS = []; return; }
  if (raw === null || raw === undefined) { _usersState = 'absent'; USERS = []; }
  else {
    var res = readJSONKey('ms_users');                     // an unparsable list is copied aside (ms_users_corrupt_<time>) here
    if (res.ok && Array.isArray(res.value)) {
      USERS = res.value.filter(function(u){ return u && typeof u==='object' && SU.isSafeId(u.id) && u.name; });
      USERS.forEach(function(u){ u.role = SafeUI.role(u.role); });   // an unknown role value is a plain user
      _usersState = USERS.length ? 'ok' : 'empty';
    } else { USERS = []; _usersState = 'bad'; }
  }
  if (_usersState==='absent' && _isDevHost() && !_devSeedOff()) {
    // local development only (js/dev-seed.js is never deployed): a PIN-less admin so the app can be opened with _completeLogin(USERS[0])
    USERS = [{id:'u1',name:'Dev Admin',role:'admin',pin:'',companyIds:[activeCompanies()[0].id],avatar:'D',color:'#714B67',dev:true}];
    if (_saveUsers()) _usersState = 'ok';
  }
  // production: USERS stays empty and the login screen shows the first-run setup (only when the list is absent)
}
function _devSeedOff() { try { return !!localStorage.getItem('ms_dev_seed_off'); } catch (e) { return false; } }
function _restoreSidebarState(){
  try{var c=localStorage.getItem("ms_sidebar_collapsed");if(c==="1"){var s=document.getElementById("side");if(s)s.classList.add("collapsed");}}catch(e){}
}
/* Companies the user may open: every active company for an admin, otherwise the active ones listed in user.companyIds. */
function _allowedCompanyIds(user) {
  if (!user || typeof user!=='object') return [];
  var act = activeCompanies().map(function(c){return c.id;});
  if (SafeUI.role(user.role)==='admin') return act;
  var mine = Array.isArray(user.companyIds) ? user.companyIds : [];
  return act.filter(function(id){ return mine.indexOf(id)>=0; });
}
function _canOpenCompany(cid) { return _allowedCompanyIds(CURRENT_USER).indexOf(cid)>=0; }
function _allowedCompanies() { var ids=_allowedCompanyIds(CURRENT_USER); return COMPANIES.filter(function(c){return ids.indexOf(c.id)>=0;}); }
/* List filters, selections and search boxes belong to the company that was open: nothing of them survives a switch. */
function resetPageState() {
  if (typeof pmFilter!=='undefined') pmFilter='';
  if (typeof pmBrand!=='undefined') pmBrand='';
  if (typeof pmOnlyMissing!=='undefined') pmOnlyMissing=false;
  if (typeof brandSearch!=='undefined') { brandSearch=''; brandCatFilter=''; prodSearch=''; prodCatFilter=''; }
  if (typeof _bomTagFilter!=='undefined') _bomTagFilter='';
  if (typeof bomSearch!=='undefined') bomSearch='';
  if (typeof tmplSearch!=='undefined') tmplSearch='';
  if (typeof _plFilter!=='undefined') { _plFilter=''; _plCat=''; _plBrand=''; _plPriceMin=''; _plPriceMax=''; _plSel=new Set(); }
  if (typeof custSearch!=='undefined') { custSearch=''; custTypeFilter=''; custShowArchived=false; }
  if (typeof qFilter!=='undefined') { qFilter='all'; qSearch=''; qPage=0; }
  if (typeof qShowVoid!=='undefined') qShowVoid=false;
  if (typeof purSearch!=='undefined') { purSearch=''; purFilter='all'; purShowVoid=false; }
  if (typeof invSearch!=='undefined') { invSearch=''; invFilter='all'; invShowVoid=false; }
}
/* A dialog, the notes panel or a search overlay belongs to the company / user that opened it: close them before either changes. */
function _closeOverlays() {
  ['closeMo','closeNotes','closeCmdPal','closeOdooSearch'].forEach(function(fn){ try { if (typeof window[fn]==='function') window[fn](); } catch(e){} });
}
function switchCompany(cid) {
  if (cid===CURRENT_COMPANY_ID) { closeCompanyDropdown(); return; }
  var target = COMPANIES.find(function(c){return c.id===cid;});
  if (!target || target.archived) { toast('That company is archived.', 'warning'); return; }
  if (!_canOpenCompany(cid)) { closeCompanyDropdown(); toast('You do not have access to that company.', 'warning'); return; }
  if (persistDB()===false || persistCO()===false) { if (!confirm('The current company could not be saved (storage problem). Switch anyway and lose unsaved changes?')) return; }
  _closeOverlays();
  var _kept = _stashBuilder();            // an unsaved estimate goes to THIS company's draft slot before the company changes
  CURRENT_COMPANY_ID = cid;
  try { localStorage.setItem('ms_last_company',cid); } catch(e){}
  loadCoFromCompany(cid); restoreDB();
  _resetBuilder();                         // nothing of the old company's estimate, counters or autosave survives
  resetPageState();                        // nor its list filters and selections
  _draftChecked = false; setTimeout(checkDraftRestore, 600);   // offer this company's own saved draft, if any
  go('dash'); closeCompanyDropdown();
  var cn=(COMPANIES.find(function(c){return c.id===cid;})||{}).name||cid;
  toast('Switched to: '+cn + (_kept ? ' (unsaved estimate kept as a draft in the previous company)' : ''), _kept ? 4500 : 2000);
}
function loadCoFromCompany(cid) {
  var c=COMPANIES.find(function(c){return c.id===cid;})||{};
  if (!window._CO_DEFAULTS) window._CO_DEFAULTS = JSON.parse(JSON.stringify(CO));
  Object.keys(window._CO_DEFAULTS).forEach(function(k){ CO[k]=window._CO_DEFAULTS[k]; });   // nothing of the previous company survives
  ['website','bank','ifsc','upi','city','gstin','logoData'].forEach(function(k){ CO[k]=''; });
  CO.name=c.name||'Company'; CO.tagline=c.tagline||''; CO.address=c.address||'';
  CO.phone=c.phone||''; CO.email=c.email||''; CO.gstin=c.gstin||''; CO.logoData=c.logoData||'';
  var res = readJSONKey(_ckey('co'));
  if (res.ok && res.value && typeof res.value==='object') {
    var _stale = false;
    Object.keys(res.value).forEach(function(k){
      if (CO_REMOVED_KEYS.indexOf(k)>=0) { _stale = true; return; }
      if (SU.DANGEROUS_KEYS[k] || k==='logoData') return;
      CO[k]=res.value[k];
    });
    /* migrate: the stored profile loses the settings that were removed (once; the rest of the blob is written back unchanged) */
    if (_stale && cid===CURRENT_COMPANY_ID && !Array.isArray(res.value)) {
      CO_REMOVED_KEYS.forEach(function(k){ delete res.value[k]; });
      lsWrite(_ckey('co'), JSON.stringify(res.value), 'the company profile');
    }
  }
  /* the company list (COMPANIES) is the single source of truth for these fields: a stale copy in the profile blob never wins */
  CO.name=c.name||'Company'; CO.tagline=c.tagline||''; CO.address=c.address||'';
  CO.phone=c.phone||''; CO.email=c.email||''; CO.gstin=c.gstin||'';
  if (typeof c.website==='string') CO.website=c.website;
  if (typeof c.quotePrefx==='string' && c.quotePrefx) CO.quotePrefx=c.quotePrefx;
  try { var clo=localStorage.getItem(_ckey('co_logo')); if (clo) CO.logoData=clo; } catch(e){}
}
/* settings that no longer exist (removed 2026-10): an old profile blob may still carry them, they are ignored */
var CO_REMOVED_KEYS = ['uiShape','btnStyle','animSpeed','fontFamily','fontScale','sidebarBg','bgType','density','showGST','roundTotals'];
var CO_UI_KEYS = ['uiShape','btnStyle','animSpeed','fontFamily','fontScale','sidebarMode','sidebarBg','bgType','density','logoData'];
function _coRecord() {
  var rec={}; Object.keys(CO).forEach(function(k){ if (CO_UI_KEYS.indexOf(k)<0) rec[k]=CO[k]; });
  rec.logoData='__ref__'; return rec;
}
function _saveLogoIfChanged() {
  var cur=''; try { cur=localStorage.getItem(_ckey('co_logo'))||''; } catch(e){}
  if ((CO.logoData||'')===cur) return true;
  return lsWrite(_ckey('co_logo'), CO.logoData||'', 'the company logo');
}
function persistCO() {
  if (typeof isTabStale === 'function' && isTabStale()) return false;     // another tab saved newer data: this tab must not write (banner shown)
  var ok = lsWrite(_ckey('co'), JSON.stringify(_coRecord()), 'the company profile');
  return _saveLogoIfChanged() && ok;
}
function addCompany(name,tagline) {
  if(!_userCan('delete_company')){toast('Only an admin can add a company.','warning');return null;}
  var id=SU.uuid();
  var c={id:id,name:name||'New Company',tagline:tagline||'',address:'',phone:'',email:'',gstin:'',logoData:''};
  COMPANIES.push(c); _saveCompanies(); return c;
}
function removeCompany(cid) {
  if(!_userCan('delete_company')){toast('Only an admin can remove a company.','warning');return;}
  var c = COMPANIES.find(function(x){return x.id===cid;}); if (!c) return;
  if (activeCompanies().length<=1 && !c.archived) { toast('Cannot remove the last company.','warning'); return; }
  var affected = USERS.filter(function(u){ return (u.companyIds||[]).indexOf(cid)>=0; }).length;
  window._rcId = cid;
  openDlg('Archive company "'+c.name+'"',
    '<div class="notice">The company is <b>archived, not deleted</b>: its quotes, customers, prices and settings stay stored in this browser and it can be restored. It disappears from the company switcher and is removed from '+affected+' user'+(affected===1?'':'s')+'.</div>'+
    '<div style="margin-top:12px"><span class="lbl">Type the company name to confirm</span><input id="rc-confirm" class="finp" placeholder="'+esc(c.name)+'" autocomplete="off"></div>',
    function(){
      var cc = COMPANIES.find(function(x){return x.id===window._rcId;}); if (!cc) return;
      if ((document.getElementById('rc-confirm').value||'').trim()!==cc.name.trim()) { toast('The name does not match.','warning'); return; }
      cc.archived = true; cc.archivedAt = new Date().toISOString();
      USERS.forEach(function(u){ u.companyIds=(u.companyIds||[]).filter(function(x){return x!==cc.id;}); });
      _saveCompanies(); _saveUsers(); closeMo();
      if (CURRENT_COMPANY_ID===cc.id) switchCompany(activeCompanies()[0].id); else { _updateHeaderUser(); go('companies'); }
      toast('Company archived. Restore it from the Companies page.',5000,'success');
    }, { ok:'Archive company', width:'480px', tall:false });
}
function restoreCompany(cid) {
  if(!_userCan('delete_company')){toast('Only an admin can restore a company.','warning');return;}
  var c = COMPANIES.find(function(x){return x.id===cid;}); if (!c) return;
  c.archived=false; delete c.archivedAt; _saveCompanies(); _updateHeaderUser(); go('companies');
  toast('Company restored. Add users to it on the Users page.',5000,'success');
}
function closeCompanyDropdown() { var d=document.getElementById('co-dd'); if(d) d.style.display='none'; }
function toggleCompanyDropdown() {
  var d=document.getElementById('co-dd'); if(!d) return;
  var vis=d.style.display==='block'; d.style.display=vis?'none':'block';
  if(!vis){setTimeout(function(){document.addEventListener('click',function _cdd(){d.style.display='none';document.removeEventListener('click',_cdd);},{once:true});},10);}
}
function _saveSession() { try{localStorage.setItem('ms_session',JSON.stringify({uid:(CURRENT_USER||{}).id,cid:CURRENT_COMPANY_ID}));}catch(e){} }
function _loadSession() {
  var sess=null, lc='';
  try { var raw=localStorage.getItem('ms_session'); if(raw){ var p=Safe.parseJSON(raw,null); if(p && typeof p==='object') sess=p; } } catch(e){}
  try { lc=localStorage.getItem('ms_last_company')||''; } catch(e){}
  if (sess && typeof sess.uid==='string' && sess.uid) CURRENT_USER=USERS.find(function(u){return u.id===sess.uid;})||null;
  if (!CURRENT_USER) return;                               // nobody logged in: the login screen decides
  var allowed=_allowedCompanyIds(CURRENT_USER);
  if (!allowed.length) { CURRENT_USER=null; return; }      // the account has no company any more: no session
  /* a stored company (session or last used) the user may not open is ignored */
  var cands=[sess && sess.cid, lc, CURRENT_COMPANY_ID];
  for (var i=0;i<cands.length;i++) { if (typeof cands[i]==='string' && SU.isSafeId(cands[i]) && allowed.indexOf(cands[i])>=0) { CURRENT_COMPANY_ID=cands[i]; return; } }
  CURRENT_COMPANY_ID=allowed[0];
}
function _userCan(action) {
  if(!CURRENT_USER) return false;
  var role=CURRENT_USER.role||'user';
  if(action==='view_cost') return role==='admin'||role==='manager';
  if(role==='admin') return true;
  /* manager: edits masters (edit_masters) and customers, sees cost; only the admin deletes masters / customers (delete_masters), manages users and companies */
  if(role==='manager') return action!=='manage_users'&&action!=='delete_company'&&action!=='delete_masters'&&action!=='edit_profile';   // edit_profile = the Company Profile page: admin only
  /* role 'user': can view and quote, never sees cost price, markup or cost totals (D-COST). 'view_cost' is admin/manager only. */
  return action==='view'||action==='quote';
}
function userLogout() {
  _stashBuilder();                         // an unsaved estimate stays as a draft; the next user starts clean
  _resetBuilder();
  _draftChecked = false;
  _closeOverlays();
  CURRENT_USER=null;
  try{localStorage.removeItem('ms_session');}catch(e){}
  var app=document.getElementById('app'); if(app) app.style.display='none';
  showLoginScreen();
}
function toggleUserMenu() {
  var m=document.getElementById('user-menu'); if(!m) return;
  var vis=m.style.display==='block'; m.style.display=vis?'none':'block';
  if(!vis){setTimeout(function(){document.addEventListener('click',function _udd(){m.style.display='none';document.removeEventListener('click',_udd);},{once:true});},10);}
}
function showLoginScreen() {
  var app=document.getElementById('app'); if(app) app.style.display='none';
  var ls=document.getElementById('login-screen');
  if(ls){ls.style.display='flex';_renderLoginUsers();return;}
  var el=document.createElement('div'); el.id='login-screen';
  el.style.cssText='position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--o-bg);z-index:9999;';
  el.innerHTML='<div class="o-login">'
    +'<div class="o-login-logo"><span class="o-login-mark">'+Safe.raw(window.O_SOLAR_MARK||'')+'</span>'  /* constant SVG built in js/shell.js, no stored data */
    +'<div class="o-login-word">'+((typeof esc==='function')?esc(CO.name||'MY SOLAR'):'MY SOLAR')+'</div><div class="o-login-sub">Box Estimator 360</div></div>'
    +'<span class="o-login-lbl">Choose your account</span>'
    +'<div id="login-users" role="group" aria-label="Choose your account"></div>'
    +'<div id="login-pin-section" style="display:none">'
    +'<label class="o-login-lbl" for="login-pin">PIN for <b id="login-pin-name"></b></label>'
    +'<input type="password" id="login-pin" maxlength="8" placeholder="&#8226;&#8226;&#8226;&#8226;" class="finp" autocomplete="current-password" onkeydown="if(event.keyCode===13)doLogin()">'
    +'<div id="login-err" style="color:var(--err);font-size:13px;margin-top:6px;display:none">Incorrect PIN.</div>'
    +'<button class="bA" onclick="doLogin()">Log in</button>'
    +'</div>'
    +'<div class="o-login-foot">Powered by <b>MY SOLAR</b> &#183; v6</div>'
    +'</div>';
  document.body.appendChild(el);
  _renderLoginUsers();
}
var _loginSelectedUser=null;
function _renderFirstRun(c) {
  var ps=document.getElementById('login-pin-section'); if(ps) ps.style.display='none';
  c.innerHTML='<div class="notice" style="margin-bottom:10px">First-time setup: create the administrator account. Choose a PIN of 4 to 8 digits and keep it safe.</div>'
    +'<label class="o-login-lbl" for="fr-name">Your name</label><input id="fr-name" class="finp" autocomplete="off" maxlength="60">'
    +'<label class="o-login-lbl" for="fr-pin" style="margin-top:8px">PIN (4-8 digits)</label><input id="fr-pin" class="finp" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password">'
    +'<label class="o-login-lbl" for="fr-pin2" style="margin-top:8px">Repeat PIN</label><input id="fr-pin2" class="finp" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" onkeydown="if(event.keyCode===13)createFirstAdmin()">'
    +'<div id="fr-err" style="color:var(--err);font-size:13px;margin-top:6px;display:none"></div>'
    +'<button type="button" class="bA" style="margin-top:10px;width:100%" onclick="createFirstAdmin()">Create administrator</button>';
}
/* The user list exists in this browser but cannot be used (damaged, unreadable or emptied). Never offer a new administrator here:
   that would let anybody who can break the list take over the app. Offer the safety copy instead. */
function _renderUsersUnreadable(c) {
  var ps=document.getElementById('login-pin-section'); if(ps) ps.style.display='none';
  var n=_usersSafetyCopies().length;
  c.innerHTML='<div class="notice" style="margin-bottom:10px"><b>User list could not be read.</b> '
    +'The saved list of users in this browser is damaged or empty, so nobody can log in. No new administrator can be created here.'
    +(n?' A safety copy of the damaged list was kept ('+Safe.num(n,0)+' found).':' No safety copy was found in this browser.')+'</div>'
    +(n?'<button type="button" class="bA" style="width:100%" onclick="restoreUsersFromSafetyCopy()">Restore from safety copy</button>'
        :'<div class="tx-sm tx-m">Ask the administrator or the developer to restore the user list. Do not clear the site data of this browser.</div>')
    +'<div id="fr-err" style="color:var(--err);font-size:13px;margin-top:6px;display:none"></div>';
}
/* the copies readJSONKey (js/storage.js) made of a damaged list: ms_users_corrupt_<time>, newest first */
function _usersSafetyCopies() {
  var out=[];
  try {
    for (var i=0;i<localStorage.length;i++) {
      var k=localStorage.key(i), m=/^ms_users_corrupt_(\d+)$/.exec(k||'');
      if (m) out.push({key:k, ts:+m[1]});
    }
  } catch(e){}
  return out.sort(function(a,b){return b.ts-a.ts;});
}
/* Pull the complete user objects out of a list that may be cut off in the middle (string-aware brace matching). */
function _salvageUsers(text) {
  var found=[], depth=0, start=-1, inStr=false, esc2=false, t=String(text||'');
  for (var i=0;i<t.length;i++) {
    var ch=t.charAt(i);
    if (inStr) { if (esc2) esc2=false; else if (ch===String.fromCharCode(92)) esc2=true; else if (ch==='"') inStr=false; continue; }
    if (ch==='"') { inStr=true; continue; }
    if (ch==='{') { if (depth===0) start=i; depth++; }
    else if (ch==='}' && depth>0) { depth--; if (depth===0 && start>=0) { var o=Safe.parseJSON(t.slice(start,i+1),null); if (o && typeof o==='object' && SU.isSafeId(o.id) && o.name) { o.role=SafeUI.role(o.role); found.push(o); } start=-1; } }
  }
  return found;
}
function restoreUsersFromSafetyCopy() {
  var er=document.getElementById('fr-err');
  function bad(m){ if(er){er.textContent=m;er.style.display='block';} else toast(m,6000,'error'); }
  var copies=_usersSafetyCopies();
  for (var i=0;i<copies.length;i++) {
    var raw=null; try { raw=localStorage.getItem(copies[i].key); } catch(e){}
    var list=_salvageUsers(raw);
    if (!list.length) continue;
    if (!list.some(function(u){return u.role==='admin';})) continue;      // a list without an administrator cannot be managed
    USERS=list;
    if (!_saveUsers()) { USERS=[]; return bad('Could not save (browser storage problem).'); }
    _usersState='ok';
    toast('Restored '+list.length+' user'+(list.length===1?'':'s')+' from the safety copy.',6000,'success');
    _renderLoginUsers();
    return;
  }
  bad('No usable administrator was found in the safety copies.');
}
function createFirstAdmin() {
  var name=((document.getElementById('fr-name')||{}).value||'').trim(), pin=(document.getElementById('fr-pin')||{}).value||'', pin2=(document.getElementById('fr-pin2')||{}).value||'';
  var er=document.getElementById('fr-err');
  function bad(m){ if(er){er.textContent=m;er.style.display='block';} }
  /* first run means ms_users was never written: a damaged, unreadable or emptied list never gets here */
  var stored=null, readable=true; try { stored=localStorage.getItem('ms_users'); } catch(e){ readable=false; }
  if(USERS.length || _usersState!=='absent' || !readable || stored!==null) return;
  if(!name) return bad('Enter your name.');
  if(!SU.checkPin(pin)) return bad('The PIN must be 4 to 8 digits.');
  if(pin!==pin2) return bad('The two PINs do not match.');
  USERS=[{id:SU.uuid(),name:name,role:'admin',pin:pin,companyIds:[activeCompanies()[0].id],avatar:name.charAt(0).toUpperCase(),color:'#714B67'}];
  if(!_saveUsers()){ USERS=[]; return bad('Could not save (browser storage problem).'); }
  _usersState='ok';
  _completeLogin(USERS[0]);
}
function _renderLoginUsers() {
  var c=document.getElementById('login-users'); if(!c) return;
  if(!USERS.length){ if(_usersState==='absent') _renderFirstRun(c); else _renderUsersUnreadable(c); return; }
  c.innerHTML=USERS.map(function(u){
    var ini=SafeUI.initials(u.name), col=Safe.css(u.color);
    return '<button type="button" class="lu-card" data-uid="'+esc(u.id)+'" onclick="selectLoginUser(this.dataset.uid)">'
      +'<span class="lu-av"'+(col?' style="background:'+col+'"':'')+'>'+esc(ini)+'</span>'
      +'<span class="lu-name">'+esc(u.name)+'</span>'
      +'<span class="lu-role">'+esc(SafeUI.role(u.role))+'</span></button>';
  }).join('');
}
function selectLoginUser(uid) {
  _loginSelectedUser=USERS.find(function(u){return u.id===uid;})||null; if(!_loginSelectedUser) return;
  if(!_loginSelectedUser.pin){_completeLogin(_loginSelectedUser);return;}
  var ps=document.getElementById('login-pin-section'); var pn=document.getElementById('login-pin-name');
  var pi=document.getElementById('login-pin'); var er=document.getElementById('login-err');
  if(ps) ps.style.display='block'; if(pn) pn.textContent=_loginSelectedUser.name;
  if(pi){pi.value='';pi.focus();} if(er) er.style.display='none';
}
function doLogin() {
  if(!_loginSelectedUser){toast('Select a user first.','warning');return;}
  var pin=(document.getElementById('login-pin')||{}).value||'';
  if(_loginSelectedUser.pin&&pin!==_loginSelectedUser.pin){
    var er=document.getElementById('login-err'); if(er){er.style.display='block';er.textContent='Incorrect PIN. Try again.';} return;
  }
  _completeLogin(_loginSelectedUser);
}
function _completeLogin(user) {
  if(!user || typeof user!=='object') return;
  user.role=SafeUI.role(user.role);                          // an unknown role value is a plain user
  var allowed=_allowedCompanyIds(user);                       // admin: every active company; others: their own
  /* nobody is logged in until the company checks pass: CURRENT_USER stays as it was when this returns early */
  if(!allowed.length){ toast('No company is assigned to this user. Ask an administrator.', 6000, 'error'); return; }
  var lc=''; try { lc=localStorage.getItem('ms_last_company')||''; } catch(e){}
  if(allowed.indexOf(CURRENT_COMPANY_ID)<0) CURRENT_COMPANY_ID=(allowed.indexOf(lc)>=0)?lc:allowed[0];
  CURRENT_USER=user;
  _saveSession();
  loadCoFromCompany(CURRENT_COMPANY_ID); restoreDB();
  _resetBuilder();
  var ls=document.getElementById('login-screen'); if(ls) ls.style.display='none';
  var app=document.getElementById('app'); if(app) app.style.display='';
  _updateHeaderUser(); go('dash');
  toast('Welcome, '+user.name, 2200, 'success');
  setTimeout(checkDraftRestore, 600);
}
function _updateHeaderCompany() { _updateHeaderUser(); }
// Users / Companies / Settings are admin-only: hide their menu entries for other roles (go() also blocks the pages)
function _applyRoleMenus() {
  var admin = _userCan('manage_users');
  // every entry that opens a restricted page (menu item, sidebar button, home tile) follows the role matrix
  ['users','companies','settings','purchase','invoices','price','masters','pricelist'].forEach(function(pg){
    var ok = _pageAllowed(pg);
    document.querySelectorAll('.o-dd-item[data-page="'+pg+'"], #sni-'+pg+', .o-home-tile[data-page="'+pg+'"], .o-app[data-app="'+pg+'"], .o-menu-item[data-pages="'+pg+'"]').forEach(function(el){ el.style.display = ok ? '' : 'none'; });
  });
  // a whole menu (e.g. "Products") disappears when none of its pages is allowed
  document.querySelectorAll('.o-menu-item[data-pages]').forEach(function(m){
    var pgs = (m.getAttribute('data-pages')||'').split(/\s+/).filter(Boolean);
    if (pgs.length > 1) m.style.display = pgs.some(function(p){ return _pageAllowed(p); }) ? '' : 'none';
  });
  document.querySelectorAll('.o-dd-hdr').forEach(function(h){ if (/^Access$/i.test(h.textContent.trim())) h.style.display = admin ? '' : 'none'; });
  document.querySelectorAll('.nst').forEach(function(h){ if (/^Admin$/i.test(h.textContent.trim())) h.style.display = admin ? '' : 'none'; });
}
function _updateHeaderUser() {
  var cn=document.getElementById('hd-company-name'); var cu=document.getElementById('hd-user-name');
  var cur=document.getElementById('hd-user-role'); var cav=document.getElementById('hd-user-avatar');
  var cc=COMPANIES.find(function(c){return c.id===CURRENT_COMPANY_ID;})||{};
  var u=CURRENT_USER||{};
  if(cn) cn.textContent=cc.name||CO.name||'MY SOLAR';
  if(cu) cu.textContent=u.name||'';
  if(cur){cur.textContent=u.role||'';cur.dataset.role=u.role||'';}
  if(cav){var ini=(u.name||'?').split(' ').map(function(w){return w[0];}).join('').toUpperCase().slice(0,2);cav.textContent=ini;cav.style.background=u.color||'var(--A)';}
  var dd=document.getElementById('co-dd'); if(dd) dd.innerHTML=_companyDropdownHTML();
  _applyRoleMenus();
}
/* Final markup (real buttons, classes from css/shell.css): only the companies this user may open; "+ Add Company" for admins only. */
function _companyDropdownHTML() {
  var html='';
  _allowedCompanies().forEach(function(c){
    var ia=c.id===CURRENT_COMPANY_ID;
    html+='<button type="button" role="menuitemradio" aria-checked="'+(ia?'true':'false')+'" class="co-dd-item'+(ia?' on':'')+'" data-cid="'+esc(c.id)+'" onclick="switchCompany(this.dataset.cid)">'
        +'<span class="co-nm">'+esc(c.name)+'</span>'+(ia?'<span class="co-ck" aria-hidden="true">&#10003;</span>':'')+'</button>';
  });
  if(_userCan('delete_company')){
    html+='<div class="dd-sep" role="separator"></div>'
        +'<button type="button" role="menuitem" class="co-dd-item co-dd-add" onclick="openAddCompany()">&#x2B; Add Company</button>';
  }
  return html;
}
function openAddCompany() {
  closeCompanyDropdown();
  if(!_userCan('delete_company')){toast('Only an admin can add a company.','warning');return;}
  _openCompanyModal(null);        // the same dialog as Companies > Add Company
}
function rManageUsers() {
  if (!_userCan('manage_users')) return '<div class="empty card p4"><div class="empty-ico">🔒</div><div class="empty-title">Admin Access Required</div><div class="empty-sub">Only users with manage_users permission can access this section.</div></div>';
  var rows = USERS.map(function(u){
    var ini = SafeUI.initials(u.name);
    var role = SafeUI.role(u.role);                               // only admin | manager | user is ever shown or used
    var roleColors = {Admin:'var(--A)',Manager:'var(--info)',Sales:'var(--ok)',Viewer:'var(--o-text3)'};   // (keys never match the lower-case roles: same grey badge as before)
    var rc = Safe.css(Object.prototype.hasOwnProperty.call(roleColors,role)?roleColors[role]:'')||'var(--o-text3)';
    return '<tr onclick="'+Safe.call('openEditUser',u.id)+'" style="cursor:pointer">'+
      '<td><div class="user-avatar" style="background:'+(Safe.css(u.color)||'var(--A)')+'">'+esc(ini)+'</div></td>'+
      '<td><div class="fw7">'+esc(u.name)+'</div>'+(u.email?'<div class="tx-xs tx-m">'+esc(u.email)+'</div>':'')+
      '</td>'+
      '<td><span class="badge" style="background:'+rc+'22;color:'+rc+';border-color:'+rc+'44">'+esc(role)+'</span></td>'+
      '<td class="tx-sm">'+(Array.isArray(u.companyIds)?u.companyIds:[]).map(function(cid){var cx=COMPANIES.find(function(x){return x.id===cid;});return cx?'<span class="tag">'+esc(cx.name)+'</span>':esc(cid);}).join(' ')+'</td>'+
      '<td class="td-c"><span class="badge '+(u.pin?'badge-ok':'badge-neu')+'">'+(u.pin?'PIN Set':'No PIN')+'</span></td>'+
      '<td onclick="event.stopPropagation()" class="td-actions">'+
        '<button class="xs bG" onclick="event.stopPropagation();'+Safe.call('openEditUser',u.id)+'">Edit</button> '+
        (USERS.length>1?'<button class="xs bR" onclick="event.stopPropagation();'+Safe.call('deleteUser',u.id)+'">Del</button>':'')+
      '</td>'+
    '</tr>';
  }).join('');
  return '<div class="mod-wrap">'+
    '<div class="flex ic jb mb3">'+
      '<div><div class="pgt">User Management</div><div class="pgt-sub">'+USERS.length+' user'+(USERS.length!==1?'s':'')+' · manage access & roles</div></div>'+
      '<button class="bA" onclick="openAddUser()"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 3v14M3 10h14"/></svg> Add User</button>'+
    '</div>'+
    '<div class="card" style="overflow:hidden"><div class="tbl-scroll">'+
      '<table class="mod-table"><thead><tr>'+
        '<th style="width:44px"></th><th>Name</th><th style="width:110px">Role</th>'+
        '<th>Companies</th><th style="width:90px" class="td-c">PIN</th><th style="width:110px">Actions</th>'+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
    '</div></div>'+
    '<div class="notice" style="margin-top:10px"><svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 7h.01"/></svg>'+
      'Click any row to edit user. PIN protects login. Admin role has full access.'+
    '</div>'+
  '</div>';
}
function _needAdmin(msg) { if (_userCan('manage_users')) return true; toast(msg||'Only an admin can manage users.','warning'); return false; }
function openAddUser(){ if(!_needAdmin()) return; _openUserModal(null);}
function openEditUser(uid){ if(!_needAdmin()) return; var u=USERS.find(function(u){return u.id===uid;})||null;_openUserModal(u);}
function _openUserModal(u) {
  if(!_needAdmin()) return;                    // checked here as well: this function can be reached without the page
  var coOpts=activeCompanies().map(function(c){var ck=(u?((u.companyIds||[]).indexOf(c.id)>=0):(c.id===CURRENT_COMPANY_ID))?'checked':'';   /* a new user starts with the open company only */return '<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" value="'+esc(c.id)+'" '+ck+'> '+esc(c.name)+'</label>';}).join('');
  var colors=['#c8700a','#1848a0','#1a7a40','#6b21a8','#0b6960','#c42424'];
  var colorBtns=colors.map(function(c){
    var isSel=u&&u.color===c;
    return '<span class="co-btn" data-col="'+Safe.attr(c)+'" style="display:inline-block;width:22px;height:22px;border-radius:50%;background:'+Safe.css(c)+';cursor:pointer;border:2.5px solid '+(isSel?'#000':'transparent')+'"></span>';
  }).join('');
  openMo('user-mo',u?'Edit User':'Add User',
    '<div class="mo-field-group">'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="u-name" class="finp" value="'+(u?esc(u.name):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Role</span><div class="mo-field-val"><select id="u-role" class="finp"><option value="admin"'+(u&&u.role==='admin'?' selected':'')+'>Admin — Full access</option><option value="manager"'+(u&&u.role==='manager'?' selected':'')+'>Manager — No user settings</option><option value="user"'+(u&&u.role==='user'?' selected':'')+'>User — View + Quote only</option></select></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">PIN</span><div class="mo-field-val"><input id="u-pin" class="finp" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="'+(u?'Leave blank to keep the current PIN':'4 to 8 digits')+'" value=""></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Companies</span><div class="mo-field-val" style="display:flex;flex-direction:column;gap:5px">'+coOpts+'</div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Color</span><div class="mo-field-val" style="display:flex;gap:6px;align-items:center">'+colorBtns+'<input type="hidden" id="u-color" value="'+esc(u&&Safe.css(u.color)?u.color:colors[0])+'"></div></div>'
    +'</div>',
    function(){
      if(!_needAdmin()) return;                  // the role may have changed while the dialog was open
      var name=(document.getElementById('u-name')||{}).value||''; if(!name.trim()){toast('Name required','warning');return;}
      var roleRaw=(document.getElementById('u-role')||{}).value;
      if(roleRaw!=='admin' && roleRaw!=='manager' && roleRaw!=='user'){ toast('Choose a role: Admin, Manager or User.','warning'); return; }
      var role=roleRaw;
      var pin=(document.getElementById('u-pin')||{}).value||'';
      var color=Safe.css((document.getElementById('u-color')||{}).value)||colors[0];
      var cIds=[]; document.querySelectorAll('#user-mo input[type=checkbox]:checked,#mo-b input[type=checkbox]:checked').forEach(function(cb){ if(cIds.indexOf(cb.value)<0) cIds.push(cb.value); });
      var actIds=activeCompanies().map(function(c){return c.id;});
      cIds=cIds.filter(function(id){return actIds.indexOf(id)>=0;});           // only real, active companies
      if(!cIds.length){ toast('Tick at least one company for this user.','warning'); return; }
      if(pin==='' && !u){ toast('A PIN of 4 to 8 digits is required for a new user.','warning'); return; }
      if(pin!=='' && !SU.checkPin(pin)){ toast('The PIN must be 4 to 8 digits.','warning'); return; }
      if(u && u.role==='admin' && role!=='admin' && USERS.filter(function(x){return x.role==='admin' && x.id!==u.id;}).length===0){
        toast('This is the last administrator. Make another user an admin first.',5000,'warning'); return; }
      if(u){u.name=name.trim();u.role=role;if(pin!=='')u.pin=pin;u.companyIds=cIds;u.color=color;}
      else USERS.push({id:SU.uuid(),name:name.trim(),role:role,pin:pin,companyIds:cIds,color:color});
      if(!_saveUsers()) return;
      /* the signed-in admin edited their own companies: the open company must still be one they may use */
      if(u && CURRENT_USER && u.id===CURRENT_USER.id && !_canOpenCompany(CURRENT_COMPANY_ID)){ var _al=_allowedCompanyIds(CURRENT_USER); if(_al.length) switchCompany(_al[0]); }
      closeMo(); go('users'); toast('User saved.','success');
    }
  );

  setTimeout(function(){document.querySelectorAll('.co-btn').forEach(function(el){el.addEventListener('click',function(){document.getElementById('u-color').value=el.dataset.col;el.parentNode.querySelectorAll('.co-btn').forEach(function(b){b.style.borderColor='transparent';});el.style.borderColor='#000';});});},50);}
function deleteUser(uid) {
  if(!_needAdmin('Only an admin can delete users.')) return;
  if(uid===((CURRENT_USER||{}).id)){toast('Cannot delete yourself.','warning');return;}
  var t=USERS.find(function(u){return u.id===uid;}); if(!t) return;
  if(t.role==='admin' && USERS.filter(function(x){return x.role==='admin' && x.id!==uid;}).length===0){ toast('This is the last administrator and cannot be deleted.',5000,'warning'); return; }
  if(!confirm('Delete user "'+t.name+'"?')) return;
  USERS=USERS.filter(function(u){return u.id!==uid;}); _saveUsers(); go('users'); toast('User deleted.');
}

// ── RECENTLY VIEWED RECORDS ────────────────────────────────────────
var _recentPages = [];  // [{page, label, time}] max 10

function _trackRecent(page, label) {
  _recentPages = _recentPages.filter(function(r){return r.page!==page;});
  _recentPages.unshift({page:page, label:label||page, time:Date.now()});
  if (_recentPages.length > 10) _recentPages.pop();
  try { localStorage.setItem('ms_recent', JSON.stringify(_recentPages)); } catch(e){}
  _renderRecentBtn();
}
function _loadRecent() {
  try {
    var r=Safe.parseJSON(localStorage.getItem('ms_recent'),[]);
    // keep only well-formed entries: page = a short lower-case page name, label = text
    _recentPages=(Array.isArray(r)?r:[]).filter(function(x){ return x && typeof x==='object' && /^[a-z]{2,20}$/.test(String(x.page)) && isFinite(+x.time); }).slice(0,10);
  } catch(e){}
}
function _renderRecentBtn() {
  var cnt = document.getElementById('recent-cnt');
  if (cnt) cnt.textContent = _recentPages.length > 0 ? _recentPages.length : '';
}
function toggleRecentPanel() {
  var dd = document.getElementById('recent-dd');
  if (!dd) return;
  var vis = dd.style.display==='block';
  dd.style.display = vis ? 'none' : 'block';
  if (!vis) {
    dd.innerHTML = '<div style="padding:8px 14px;font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid var(--bd2)">Recently Viewed</div>'
      + (_recentPages.length ? _recentPages.map(function(r){
          var ago = _timeAgo(r.time);
          return '<div data-page="'+esc(r.page)+'" class="recent-item" style="display:flex;align-items:center;gap:8px;padding:9px 14px;cursor:pointer;font-size:13px" onclick="'+Safe.call('go',r.page)+';toggleRecentPanel()">'
            +'<span style="font-size:16px">'+esc(_pageIcon(r.page))+'</span>'
            +'<div style="flex:1"><div style="font-weight:600;color:var(--t0)">'+esc(r.label)+'</div>'
            +'<div style="font-size:11px;color:var(--t3)">'+esc(ago)+'</div></div>'
            +'</div>';
        }).join('') : '<div style="padding:20px;text-align:center;color:var(--t3);font-size:13px">No recent pages</div>');
    setTimeout(function(){document.addEventListener('click',function _rdd(){dd.style.display='none';document.removeEventListener('click',_rdd);},{once:true});},10);
  }
}
function _pageIcon(page){
  var icons={dash:'',build:'',quotes:'',customers:'',invoices:'',purchase:'',price:'',masters:'',pricelist:'',users:'',profile:''};
  return icons[page]||'';
}
function _timeAgo(ts) {
  var s = Math.floor((Date.now()-ts)/1000);
  if (s<60) return 'just now';
  if (s<3600) return Math.floor(s/60)+'m ago';
  if (s<86400) return Math.floor(s/3600)+'h ago';
  return Math.floor(s/86400)+'d ago';
}


/* ══════════════════════════════════════════════════════
   EMS DESIGN SYSTEM — ADVANCED FEATURES
   Ported from MY SOLAR EMS v9 to Box Estimator 360
══════════════════════════════════════════════════════ */

// ── Dark Mode ──────────────────────────────────────────
function toggleDarkMode() {
  var cur = document.documentElement.getAttribute('data-theme');
  var next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  var btn = document.getElementById('themeToggleBtn');
  // icon preserved - only update aria-label
  if (btn) btn.setAttribute('title', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  try { localStorage.setItem('ms_theme', next); } catch(e){}
  _syncThemeColor(next);
}
/* The browser bar colour follows the in-app toggle, not only the system setting (QA 4, Q4-25).
   index.html ships two <meta name="theme-color"> tags (light / dark by media query): once the user chose a theme there is one tag with one colour. */
function _syncThemeColor(theme) {
  try {
    var color = theme === 'dark' ? '#1D1F24' : theme === 'light' ? '#F8F9FA' : '';
    if (!color) return;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas || !metas.length) return;
    metas[0].removeAttribute('media');
    metas[0].setAttribute('content', color);
    for (var i = 1; i < metas.length; i++) if (metas[i].parentNode) metas[i].parentNode.removeChild(metas[i]);
  } catch(e) {}
}

function _initDarkMode() {
  try {
    var saved = localStorage.getItem('ms_theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
      var btn = document.getElementById('themeToggleBtn');
      if (btn) btn.setAttribute('title', saved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      _syncThemeColor(saved);
    }
  } catch(e){}
}

// ── Global Spotlight Search (EMS openOdooSearch ported) ─
function openOdooSearch() {
  closeCmdPal();
  document.getElementById('osearchOverlay').classList.add('open');
  document.getElementById('osearchPanel').classList.add('open');
  document.getElementById('osearchPanel').style.display = '';
  _gsQ = ''; _gsActive = -1; _gsResults = [];
  var _res = document.getElementById('osearchResults'); if (_res) _res.innerHTML = '';
  var _bar = document.getElementById('osearch-filters'); if (_bar) _bar.innerHTML = '';
  var inp = document.getElementById('osearchInput');
  if (inp) { inp.value = ''; inp.focus(); }
}

function closeOdooSearch() {
  document.getElementById('osearchOverlay').classList.remove('open');
  var _p = document.getElementById('osearchPanel');
  _p.classList.remove('open');
  _p.style.display = '';
  _gsQ = ''; _gsActive = -1;
}

// ── Global keyboard shortcuts (Esc / Ctrl+S / Ctrl+N / Ctrl+K) ─────
function _initGlobalKeys() {
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeOdooSearch();
      closeCmdPal();
      closeNotes();
      var side = document.getElementById('side');
      if (side) side.classList.remove('nav-open');
      if(document.getElementById('mo')&&document.getElementById('mo').classList.contains('on'))closeMo();
    }
    if(!(e.ctrlKey||e.metaKey)) return;
    if(e.key!=='s'&&e.key!=='n'&&e.key!=='k') return;
    if(!CURRENT_USER){ e.preventDefault(); return; }      // login screen: no shortcut may reach the app behind it
    if((e.key==='s'||e.key==='n')&&_overlayOpen()){ e.preventDefault(); return; }   // a search box / palette / dialog is open
    if(e.key==='s'){e.preventDefault();
      if(PAGE==='build'){saveQuote();}else if(PAGE==='profile'){saveCoProfile();}}
    if(e.key==='n'){e.preventDefault();newQuote();}
    if(e.key==='k'){e.preventDefault();if(typeof openOdooSearch==='function')openOdooSearch();}
  });
}

// ── Activity Log panel (EMS-style) ────────────────────
/* showActivityLog: see original BE engine below */


// ── Init: dark mode + global keyboard shortcuts ─────────
function _emsInit() {
  _initDarkMode();
  _initGlobalKeys();
  _initWizardAutosave();
}
/* Every wizard text box that sets a BLD field in its own handler (customer, project, site, quote no., date, title, terms, delivery,
   validity) also schedules the draft autosave. One delegated listener: the inline handlers run first (target phase), this runs after
   them at the document, so no template needs an extra call. The unsaved-changes flag comes from the BLD signature (_bldSig). */
var WIZ_AUTOSAVE_IDS = { 'b-qno':1, 'b-dt':1, 'b-ttl':1, 'b-cust':1, 'b-proj':1, 's3-cust':1, 's3-proj':1, 's3-site':1, 's3-terms':1, 's3-del':1, 's3-val':1 };
function _wizInputHook(t) {
  if (!t || !t.id || !Object.prototype.hasOwnProperty.call(WIZ_AUTOSAVE_IDS, t.id) || PAGE !== 'build') return false;
  autoSaveSchedule();
  return true;
}
function _initWizardAutosave() {
  document.addEventListener('input', function (e) { _wizInputHook(e.target); }, false);
  document.addEventListener('change', function (e) { _wizInputHook(e.target); }, false);
}

/* ── END EMS INTEGRATION ADDITIONS ────────────────────── */

/* Original Box Estimator Engine */
'use strict';
/* ══════════════════════════════════════════════════════
   DATA
══════════════════════════════════════════════════════ */
const DB = {
  // Masters start EMPTY. Real data comes from the user (and, from Phase 3, the server).
  // Local-only sample data lives in js/dev-seed.js and is loaded by _applyDevSeed().
  brands: [],
  products: [],
  boms: [],
  prices: {},
  quotes: [],
  customers: [],
  invoices: [],
  purchases: [],
  pricelists: [],
  activity: [],
  counters: { quote: 0, invoice: {} },   // per company, never reset, never reused: quote seq + invoice seq per financial year
  cats: ['DCDB','ACDB 1Ph','ACDB 3Ph','Combiner','AC Isolator','ACDB+NVR','AC Combiner','SMB']
};


/* ══════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════ */
let _uid = 3000;
function _seedUid() {
  // also looks INSIDE records (payments, BOM entries and items, purchase items): a new id must not repeat one of those
  var m = SalesUtils.maxNumericId([(DB.quotes||[]),(DB.customers||[]),(DB.invoices||[]),(DB.purchases||[]),(DB.boms||[])]);
  if (m > _uid) _uid = m;
}
const uid = () => ++_uid;
/* Number display. fmt = whole number (counts, dashboards); fmtm = money with 2 decimals (quotes, prints,
   invoices, purchase). A real NaN/Infinity is a bug: it is logged, and shown as "NaN" on localhost so it
   cannot hide as "0". null/undefined/'' (a missing value) still shows 0. */
const _DEV_HOST = (typeof location !== 'undefined') && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
function _numOk(n) {
  if (n === null || n === undefined || n === '') return 0;
  var v = +n;
  if (isNaN(v) || !isFinite(v)) {
    try { console.warn('fmt: value is not a number:', n, (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 4).join(' | ')); } catch (e) {}
    return null;
  }
  return v;
}
const fmt  = n => { var v = _numOk(n); if (v === null) return _DEV_HOST ? 'NaN' : '0'; return Math.round(v).toLocaleString('en-IN'); };
const fmtm = n => { var v = _numOk(n); if (v === null) return _DEV_HOST ? 'NaN' : '0.00'; return v.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2}); };
const fd   = (n, d=1) => (+n||0).toFixed(d);
const esc  = Safe.esc;   // HTML text and quoted attribute values (js/safe.js). Never use it inside onclick="..." strings: Safe.call / Safe.js there.
// Local calendar date (IST 00:00-05:30 must not give yesterday). Logic lives in js/sales-utils.js.
const today = () => SalesUtils.todayLocal();

/* ── Sales helpers (ids, roles, status badges, icons, one place that reads a quote's payable total) ── */
function _eqId(a, b) { return a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b); }
function _byId(list, id) { return (list || []).find(function(x){ return _eqId(x.id, id); }); }
// ids go into inline handlers through data-id (safe for any id text):  <button data-id="..." onclick="fn(this.dataset.id)">
// The ONE place that reads a quote's payable total. Invoice amount, dashboard, lists and charts all call it.
// Reads the saved computeTotals snapshot (q.totals.payable = whole rupee after round-off); old records fall back to q.final / q.sell.
function invoiceAmountFor(q) {
  if (!q) return 0;
  var t = q.totals;
  if (t && t.payable !== undefined && t.payable !== null && t.payable !== '' && isFinite(+t.payable)) return SalesUtils.round2(+t.payable);
  var v = +q.final;
  if (!isFinite(v) || q.final === null || q.final === undefined || q.final === '') v = +q.sell;
  return isFinite(v) ? SalesUtils.round2(v) : 0;
}
// cost / sell basis for markup maths (ex-GST). Uses the saved totals when present, else cost and sell.
function quoteMarkupBasis(q) {
  var t = q && q.totals;
  /* taxable = sell after discount, before GST: (taxable - cost) / cost is the markup that was really earned (QA 2, Q2-L3) */
  if (t && isFinite(+t.cost) && isFinite(+t.taxable)) return { cost: +t.cost, sell: +t.taxable };
  if (t && isFinite(+t.cost) && isFinite(+t.subtotal)) return { cost: +t.cost, sell: +t.subtotal - (+t.discount || 0) };
  return { cost: +(q && q.cost), sell: +(q && q.sell) - (+(q && q.discAmt) || 0) };
}
/* Quotes: admin / manager edit any quote that is not void; role "user" only its own DRAFTS (createdBy). Old quotes without an owner: admin / manager only. */
function _canEditQuote(q) { return SalesUtils.canEditQuote(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q); }
function _canDeleteDraft(q) {
  return SalesUtils.canDeleteDraft(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q,
    _quoteInvoices(q).length > 0, (DB.purchases || []).some(function(p){ return _eqId(p.qid, q.id); }));
}
function _canViewCost() { return typeof _userCan === 'function' && _userCan('view_cost'); }
// admin + manager: change status, invoice, payments, void, purchase lists. Role "user": view and create/save quotes only.
function _canSalesAdmin() { return typeof _userCan === 'function' && _userCan('sales_admin'); }
function _needSalesAdmin() {
  if (_canSalesAdmin()) return true;
  toast('Your role can view and create quotes only', 'warning');
  return false;
}
// Role matrix lives in js/sales-utils.js (tested). Role "user" has no Purchase / Invoices; managers have no admin pages.
// Price Matrix, Masters (brands, products, BOM templates) and Price List show cost: admin + manager only (CEO decision 1, 2026-10-14)
var MASTERS_PAGES = { price: 1, masters: 1, pricelist: 1 };
function _pageAllowed(pg) {
  if (!SalesUtils.roleCanOpenPage(CURRENT_USER ? CURRENT_USER.role : 'user', pg)) return false;
  if (MASTERS_PAGES.hasOwnProperty(pg)) return _userCan('edit_masters');
  return true;
}
function _needPage(pg) {
  if (_pageAllowed(pg)) return true;
  toast('Your role cannot open this page', 'warning');
  return false;
}
// money with paise (invoice and payment screens): 12,34,567.50
const fmt2 = n => SalesUtils.fmtMoney2(n);

// Inline SVG icon, same look as the existing Edit / Delete buttons (stroke 1.6, 16px, currentColor)
var _SVG_PATHS = {
  edit:     '<path d="M14.5 2.5l3 3L6 17H3v-3z"/>',
  print:    '<rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/>',
  share:    '<circle cx="4.5" cy="10" r="2.2"/><circle cx="15.5" cy="4.5" r="2.2"/><circle cx="15.5" cy="15.5" r="2.2"/><path d="M6.4 9l7.2-3.6M6.4 11l7.2 3.6"/>',
  clone:    '<rect x="7" y="7" width="10" height="11" rx="1"/><path d="M3 13V3h10"/>',
  note:     '<path d="M3 3h14v10l-4 4H3z"/><path d="M7 8h6M7 11h4"/>',
  cart:     '<path d="M1.5 2h2l2.3 8.5h8.7l2-6H5.2"/><circle cx="8" cy="15.5" r="1.4"/><circle cx="14.5" cy="15.5" r="1.4"/>',
  invoice:  '<path d="M4 2h12v16l-2-1.5-2 1.5-2-1.5L8 18l-2-1.5L4 18z"/><path d="M7 7h6M7 10h6M7 13h4"/>',
  void:     '<circle cx="10" cy="10" r="7.5"/><path d="M4.7 4.7l10.6 10.6"/>',
  trash:    '<path d="M3 6h14M8 6V3h4v3M6 6l1 11h6l1-11"/>',
  pay:      '<rect x="2" y="5" width="16" height="11" rx="1.5"/><path d="M2 9h16M5 13h3"/>',
  check:    '<path d="M3.5 10.5l4 4 9-9"/>',
  restore:  '<path d="M4 8h8.5a4 4 0 010 8H7M4 8l3.5-3.5M4 8l3.5 3.5"/>',
  search:   '<circle cx="8.5" cy="8.5" r="5.5"/><path d="M13.5 13.5L18 18"/>',
  doc:      '<path d="M5 2h7l4 4v12H5z"/><path d="M12 2v4h4M8 11h6M8 14h4"/>',
  chart:    '<path d="M3 17h14M6 17V9M10 17V4M14 17v-6"/>',
  alert:    '<path d="M10 2.5L1.5 17h17z"/><path d="M10 8v4M10 14.2v.4"/>',
  customer: '<circle cx="10" cy="6.5" r="3.2"/><path d="M3.5 17c0-3.4 2.9-6 6.5-6s6.5 2.6 6.5 6"/>',
  box:      '<path d="M10 2l8 4v8l-8 4-8-4V6z"/><path d="M10 2v16M2 6l8 4 8-4"/>'
};
function svgIcon(name, size) {
  var s = Safe.num(size, 16);
  var path = Object.prototype.hasOwnProperty.call(_SVG_PATHS, name) ? _SVG_PATHS[name] : '';   // constant markup from the table above
  return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+Safe.raw(path)+'</svg>';
}
// icon button with title + aria-label; the handler gets the record id through data-id.
// fn is the NAME of a function written in our own code (never data); anything else is refused.
function iconBtn(name, label, fn, id, cls) {
  if (!/^[A-Za-z_$][\w$]*$/.test(String(fn))) fn = 'void';
  // REVIEW-accepted: fn is a function NAME written in our own code and checked above; the record id travels in data-id
  return '<button type="button" class="xs'+(cls?' '+esc(cls):'')+'" data-id="'+esc(id)+'" onclick="'+Safe.raw(fn)+'(this.dataset.id)" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+svgIcon(name)+'</button>';
}

// One status helper for every badge (soft look: tint + dark text, existing classes only)
var QUOTE_ST_CLASS = {draft:'st-draft', sent:'st-sent', won:'st-won', lost:'st-lost', invoiced:'st-invoiced', void:'badge-neu'};
var INV_ST_CLASS   = {unpaid:'badge-warn', partial:'badge-info', paid:'badge-ok', overdue:'badge-err', void:'badge-neu'};
function stLabel(s) { s = String(s||''); return s.charAt(0).toUpperCase() + s.slice(1); }
function stBadge(kind, status) {
  var map = kind === 'invoice' ? INV_ST_CLASS : QUOTE_ST_CLASS;
  var st = kind === 'invoice' ? String(status||'unpaid') : SalesUtils.normStatus(status);
  return '<span class="'+(kind==='invoice'?'badge ':'tag ')+Safe.attr(Object.prototype.hasOwnProperty.call(map,st)?map[st]:'badge-neu')+'">'+esc(stLabel(st))+'</span>';
}
// live (not void) records
function _liveQuotes() { return (DB.quotes||[]).filter(function(q){ return q.status !== 'void'; }); }
function _liveInvoices() { return (DB.invoices||[]).filter(function(i){ return !i.void; }); }
function _updateCounts() {
  var qc = document.getElementById('qcnt');       if (qc) qc.textContent = _liveQuotes().length;
  var pc = document.getElementById('pcnt');       if (pc) pc.textContent = (DB.purchases||[]).filter(function(p){return !p.void;}).length;
  var ic = document.getElementById('icnt');       if (ic) ic.textContent = _liveInvoices().length;
}

const gP   = (bid, pid) => { if(!bid||!pid) return 0; var v=DB.prices[bid+'_'+pid]; return (v!==undefined&&!isNaN(+v))?+v:0; };
const gB   = id => DB.brands.find(b => b.id === id);
const gPr  = id => DB.products.find(p => p.id === id);
const gBom = id => DB.boms.find(b => b.id === id);
const aB   = () => DB.brands.filter(b => b.on);

/* Cost rate of a BOM item inside a quote / the editor.
   Order: cr (user override, kept) -> rate (price frozen when the row was added / the quote was saved,
   0 is a valid frozen value) -> today's price matrix (only for rows that never had a rate). */
function effRate(item) {
  if (!item) return 0;
  if (item.cr !== null && item.cr !== undefined && item.cr !== '' && !isNaN(+item.cr)) return Math.max(0, +item.cr);
  if (item.rate !== null && item.rate !== undefined && item.rate !== '' && !isNaN(+item.rate)) return Math.max(0, +item.rate);
  return gP(item.bid, item.pid);
}
/* Cost rate of a BOM TEMPLATE item (DB.boms[].items[]): its own override `rate` (> 0), else the price matrix.
   Same rule is used when a template is loaded into a quote, so preview = card = quote. */
function tmplRate(i) {
  if (!i) return 0;
  if (i.rate !== null && i.rate !== undefined && i.rate !== '' && !isNaN(+i.rate) && +i.rate > 0) return +i.rate;
  return gP(i.bid, i.pid);
}
function tmplCost(t) {
  return round2(((t && t.items) || []).reduce(function (s, i) { return s + round2(tmplRate(i) * (+i.qty || 0)); }, 0));
}
/* Company GST rate (CO.gstRate). 0 is a valid rate; only a missing / non numeric value falls back to 18. */
function coGstRate() {
  var r = (CO.gstRate === '' || CO.gstRate === null || CO.gstRate === undefined) ? NaN : +CO.gstRate;
  return (isNaN(r) || r < 0) ? 18 : r;
}
/* Number or default - never turns a valid 0 into the default. */
function numOr(v, d) {
  if (v === null || v === undefined || v === '') return d;
  var n = +v;
  return isFinite(n) ? n : d;
}
/* Default markup % for new quotes (CO.marginDefault is the stored name; 0 is valid). */
function coMarkupDefault() { return Math.max(0, numOr(CO.marginDefault, 20)); }

/* Activity log entry: ISO time + user name; the newest 1000 are kept (QA 2, Q2-M6). */
function log(msg) {
  if (!Array.isArray(DB.activity)) DB.activity = [];
  SalesUtils.pushLog(DB.activity, SalesUtils.logEntry(msg, CURRENT_USER && CURRENT_USER.name));
}

// toast(msg, [durationMs | type], [type])  type: success | error | warning | info
function toast(msg, durOrType, type) {
  var dur = durOrType;
  if (typeof durOrType === 'string') { type = durOrType; dur = undefined; }
  /* a duration is passed on only when the caller asked for one or the owner changed the setting; otherwise toastEMS picks it by type (errors 8 s, others 3.2 s) */
  var set = (CO && CO.toastDuration && +CO.toastDuration !== 3000) ? +CO.toastDuration : 0;
  toastEMS(msg, type || 'success', dur || set || undefined);
}

function catTag(c) {
  const m = {
    'DCDB':'tB', 'ACDB':'tT', 'ACDB+NVR':'tA',
    'COMBINER':'tG', 'SMB':'tG', 'JB':'tP',
    'HYBRID':'tA', 'SOLAR':'tA', 'DC':'tB', 'AC':'tT'
  };
  const key = Object.keys(m).find(k => c && c.toUpperCase().includes(k.toUpperCase()));
  return '<span class="tag '+Safe.attr(key?m[key]:'tA')+'">'+esc(c)+'</span>';
}

/* ══════════════════════════════════════════════════════
   BUILDER STATE
══════════════════════════════════════════════════════ */
let BLD = {};

function openTmplPicker(){
  function _mk(fl){
    var cats=[];fl.forEach(function(b){if(cats.indexOf(b.cat)<0)cats.push(b.cat);});
    if(!fl.length)return '<div style="color:var(--t2);padding:10px">No templates match.</div>';
    return cats.map(function(cat){
      var cb=fl.filter(function(b){return b.cat===cat;});
      return '<div style="margin-bottom:14px">'+
        '<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--t3);margin-bottom:6px">'+esc(cat)+' ('+cb.length+')</div>'+
        '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:7px">'+
        cb.map(function(t){
          var cost=tmplCost(t);
          var mp=t.items.filter(function(i){return !tmplRate(i);}).length;
          return '<div onclick="'+Safe.call('_tpPick',t.id)+'" style="padding:10px 12px;border:1.5px solid var(--bdr);border-radius:var(--r2);cursor:pointer;background:var(--s0)" '+
            'onmouseover="this.style.borderColor=\'var(--A)\';this.style.background=\'var(--Alt)\'" '+
            'onmouseout="this.style.borderColor=\'var(--bdr)\';this.style.background=\'var(--s0)\'">'+
            '<div style="font-size:10px;font-weight:700;text-transform:uppercase;color:var(--t3);margin-bottom:2px">'+esc(t.cat)+'</div>'+
            '<div style="font-size:13px;font-weight:700;color:var(--t0);line-height:1.3;margin-bottom:3px">'+esc(t.n)+'</div>'+
            '<div style="font-size:11px;color:var(--t2);margin-bottom:5px">'+esc(t.specs||'')+'</div>'+
            '<div style="font-size:12px;font-weight:700;color:var(--Adk)">'+(_userCan('view_cost')?'₹'+fmt(cost):'')+(mp?' <span style="font-size:10px;color:var(--R)">('+mp+' unpriced)</span>':'')+'</div>'+
          '</div>';
        }).join('')+'</div></div>';
    }).join('');
  }
  window._tpPick=function(tid){
    var t=gBom(tid);if(!t)return;
    closeMo();
    if(!newQuote())return;
    var e=newBomEntry(t.n);
    e.tmplId=tid;
    e.specs=t.specs||'';
    e.items=t.items.map(itemFromTmpl);
    BLD.boms.push(e);
    BLD.activeBom=BLD.boms.length-1;
    BLD.step=1;
    go('build');
    toast('Started with “'+t.n+'”');
  };
  window._tpRender=function(q){
    var fl=q?DB.boms.filter(function(b){return (b.n+' '+b.cat+' '+(b.specs||'')).toLowerCase().indexOf(q.toLowerCase())>=0;}):DB.boms;
    return _mk(fl);
  };
  openMo('Select Template — New Quote',
    '<div style="margin-bottom:10px">'+
      '<input id="tp-q" placeholder="Search templates…" '+
        'oninput="document.getElementById(\'tp-bd\').innerHTML=_tpRender(this.value)" '+
        'style="width:100%;padding:8px 12px;border:1.5px solid var(--bdr);border-radius:var(--r2);font-size:13px;font-family:inherit;background:var(--s0);color:var(--t0)" autocomplete="off">'+
    '</div>'+
    '<div id="tp-bd" style="max-height:440px;overflow-y:auto">'+_mk(DB.boms)+'</div>',
  null);
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='740px';
    var el=document.getElementById('tp-q');if(el)el.focus();
  },30);
}

// Quote number: <prefix>-0001. The counter is stored with the company data, only grows and is never reset,
// so a number is never reused even after a draft is deleted. Peeking does not consume it; saving does.
function _quotePrefix() { var p = (CO && CO.quotePrefx) ? String(CO.quotePrefx).trim() : ''; return p || 'Q'; }
function autoQno() {
  _ensureCounters();
  return SalesUtils.nextQuoteNo(SalesUtils.getQuoteCounter(DB.counters, _quotePrefix()), DB.quotes, _quotePrefix()).no;
}

/* ══════════════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════════════ */
let PAGE = 'dash', mTab = 'brands', pmFilter = '', pmBrand = '', qFilter = 'all', qSearch = '', invFilter = 'all', bomSearch = '', tmplSearch = '', qSortCol = 'savedAt', qSortDir = -1, qPage = 0;
var _qSrchT = null;
// list state for Quotes / Purchase / Invoices (declared here so strict mode never sees an undeclared name)
var qShowVoid = false, purSearch = '', purFilter = 'all', purSort = 'date', purSortDir = -1, purShowVoid = false;
var invSearch = '', invSort = 'date', invSortDir = -1, invShowVoid = false;

const META = {
  dash:     ['Dashboard', 'Overview · Pipeline · Quick actions'],
  build:    ['New Estimate', 'Step-by-step BOM builder'],
  quotes:   ['Quotes', 'Manage quotations · Track status'],
  purchase: ['Purchase Lists', 'Component procurement lists'],
  invoices: ['Invoices', 'Billing & payment tracking'],
  price:    ['Price Matrix', 'Brand × Product pricing — edit inline'],
  masters:  ['All Masters', 'Brands · Products · BOM Templates'],
  customers:['Customers', 'Customer database · Contacts · Quote history'],
  settings: ['App Settings', 'Theme · Preferences · Data'],
  profile:  ['Company Profile', 'Logo · Address · GSTIN · Bank details'],
  pricelist:['Standard Pricelist', 'All products with standard prices · Download · Print'],
  users:    ['Users', 'Access rights · PIN · Companies'],
  companies:['Companies', 'Multi-company management'],
};

// Pages only an admin may open (menu entries are hidden for other roles in _applyRoleMenus)
var ADMIN_PAGES = { users: 1, companies: 1, settings: 1 };

function go(pg) {
  if (!_pageAllowed(pg)) {
    if (CURRENT_USER) toast(ADMIN_PAGES[pg] ? 'Admin access required' : 'Your role cannot open this page', 'warning');
    pg = 'dash';
  }
  if (!_osbFiring) { clearTimeout(_osbTimer); _osbKeep = null; }   // a pending search redraw must not pull the user back to the old page
  var _prevPage = PAGE;
  if (typeof closeNotes === 'function') closeNotes();
  PAGE = pg;
  var _bcLabel = (typeof META!=='undefined'&&META[pg]&&META[pg][0])?META[pg][0]:pg.charAt(0).toUpperCase()+pg.slice(1);
  _bcPush(pg, _bcLabel);
  if(typeof _trackRecent==='function') _trackRecent(pg, _bcLabel);
  document.querySelectorAll('.sni,.ni').forEach(n => n.classList.remove('on'));
  const ni = document.getElementById('sni-' + pg);
  if (ni) ni.classList.add('on');

  const [t, s] = META[pg] || [pg, ''];
  var _tw=document.getElementById('tbar-wrap');
  var _tbt=document.getElementById('tbt'); if(_tbt) _tbt.textContent = t;
  var _tbs=document.getElementById('tbs'); if(_tbs) _tbs.textContent = s;
  if(_tw) { _tw.style.display=(t)?'flex':'none'; }
  _updateCounts();

  const renders = { dash:rDash, build:rBuild, quotes:rQuotes, purchase:rPurchase, invoices:rInvoices, price:rPrice, masters:rMasters, pricelist:rPricelist, users:rManageUsers, companies:rManageCompanies, profile:rProfile, settings:_rAppSettings, customers:rCustomers };
  if (pg==='invoices' && _prevPage!=='invoices') { invFilter = 'all'; invSearch = ''; }
  if (pg==='masters' && _prevPage!=='masters') bomSearch = '';
  // every page renderer returns MARKUP in which each stored value was escaped by its builder (esc / Safe.*)
  var _render = Object.prototype.hasOwnProperty.call(renders, pg) ? renders[pg] : rDash;
  document.getElementById('cnt').innerHTML = `<div class="fin">${Safe.raw(_render())}</div>`;
  _osbRestoreFocus();
  if(pg==='dash' && typeof drawDashCharts==='function') setTimeout(drawDashCharts, 60);
  _bcRender();
  _afterRender(pg);

  const acts = {
    dash:     `<button class="bA" onclick="newQuote()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>New Estimate</button><button class="sm" onclick="exportQuotesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>CSV</button><button class="sm" onclick="showActivityLog()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1 10h3l2-7 3 14 3-10 2 3h5"/></svg></span>Activity</button><button class="sm bT" onclick="exportAllDataJSON()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M13 3a7 7 0 1 1-6 0M10 1v8"/></svg></span>Backup</button><button class="sm" onclick="importDataJSON()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 10a8 8 0 0 1 13.7-5.7L18 7M18 10a8 8 0 0 1-13.7 5.7L2 13M2 7h4M14 13h4"/></svg></span>Restore</button>`,
    build:    `<button class="bA sm no-print" onclick="saveQuote()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 2h9l3 3v13H4z"/><rect x="7" y="13" width="6" height="5"/><path d="M7 2v5h6V2"/></svg></span>Save</button><button class="sm no-print" onclick="showMarginOptimizer()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="2.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4"/></svg></span>Optimize</button><button class="sm no-print" onclick="printWithBOMSelector()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/></svg></span>Print</button>`,
    quotes:   `<button class="bA sm" onclick="newQuote()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>New Quote</button><button class="sm bG" onclick="openTmplPicker()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="1"/><path d="M3 8h14M8 8v9"/></svg></span>Template</button><button class="sm" onclick="exportQuotesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    purchase: `<button class="sm" onclick="exportPurchaseCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    invoices: `<button class="sm" onclick="exportInvoicesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    price:    `<button class="bA sm" onclick="addPriceMo()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add Price</button><button class="sm" onclick="exportPriceCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    pricelist:`<button class="bA sm" onclick="printPricelist()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/></svg></span>Print</button><button class="sm bG" onclick="exportPricelistCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>CSV</button><button class="sm" onclick="openAddProductMo(null)"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="1"/><path d="M10 7v6M7 10h6"/></svg></span>Add Product</button><button class="sm bT" onclick="openCustomerPricelist()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h12M4 10h12M4 15h7"/></svg></span>Customer</button>`,
    masters:  `<button class="bA sm" id="m-addbtn"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add</button>`,
    customers:`<button class="bA sm" onclick="openAddCustomer()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add Customer</button><button class="sm" onclick="exportCustomersCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
  };
    var _ta = document.getElementById('tbar-acts');
  if (_ta) { _ta.innerHTML = Safe.raw(Object.prototype.hasOwnProperty.call(acts, pg) ? acts[pg] : ''); }   // constant toolbar buttons defined above
  var _sb=document.getElementById('tbar-set-btn');
  if(_sb) _sb.classList.toggle('active', pg==='profile');
  var _ug=document.getElementById('undoBtn');
  var _rg=document.getElementById('redoBtn');
  var _onBuild = (pg==='build');
  if(_ug) _ug.style.display = _onBuild ? '' : 'none';
  if(_rg) _rg.style.display = _onBuild ? '' : 'none';
  if(_onBuild) _refreshUndoUI();
  if (pg === 'masters') setTimeout(refreshMAdd, 50);
  if (pg === 'profile') setTimeout(refreshProfileStatus, 50);
  setTimeout(initResize, 80);
  if (pg === 'dash') setTimeout(drawDashCharts, 120);
}



/* Small DOM touches after a page is drawn that the page templates cannot carry (kept out of the templates on purpose). */
function _afterRender(pg) {
  try {
    if (pg === 'build') _gstRateNote();
    if (pg === 'purchase') {       // received-quantity boxes accept decimals only for measured units (QA 1, Q1-10)
      var boxes = document.querySelectorAll('input[data-ii]');
      Array.prototype.forEach.call(boxes || [], function (el) {
        var pur = _byId(DB.purchases, el.dataset && el.dataset.id), it = pur && pur.items && pur.items[+el.dataset.ii];
        if (it) el.step = qtyStep(it.pid);
      });
    }
  } catch (e) { /* cosmetic only */ }
}

/* ══════════════════════════════════════════════════════
   DASHBOARD
══════════════════════════════════════════════════════ */

/* ─── ODOO-STYLE SEARCH BAR ─── */
/* Typing re-renders the page, which used to drop focus after every key. The handler is debounced and,
   once the page is redrawn, go() calls _osbRestoreFocus() to put the cursor back where it was. */
var _osbTimer = null, _osbKeep = null, _osbFiring = false;
function _osbDefer(el, fn) {
  clearTimeout(_osbTimer);
  var pg = PAGE;
  _osbTimer = setTimeout(function() {
    if (PAGE !== pg) return;                       // the user already moved to another page
    if (el && el.id) _osbKeep = { id: el.id, s: el.selectionStart, e: el.selectionEnd, pg: pg };
    _osbFiring = true;
    try { fn(); } finally { _osbFiring = false; }
  }, 220);
}
function _osbRestoreFocus() {
  var k = _osbKeep; _osbKeep = null;
  if (!k || k.pg !== PAGE) return;
  var el = document.getElementById(k.id);
  if (!el) return;
  el.focus();
  try { el.setSelectionRange(k.s, k.e); } catch (e) {}
  var dd = document.getElementById(k.id.replace(/-inp$/, '') + '-dd');   // focus handler re-opens the filter menu; keep it closed while typing
  if (dd) dd.style.display = 'none';
}
function _osbHtml(cfg) {
  /* cfg = { id, val, placeholder, filters:[], groupBys:[], sortBys:[], activeFilters:[] }
     The action / remove / onInput / onClear strings are handler CODE written as literals by our two callers (rPurchase,
     rInvoices); they never contain data. Labels are text and are escaped. id is escaped in attributes and Safe.js'd in handlers. */
  var id   = cfg.id || 'osb';
  var val  = cfg.val || '';
  var ph   = cfg.placeholder || 'Search…';
  var afs  = cfg.activeFilters || [];
  var pills = afs.map(function(af) {
    return '<span class="osb-pill" onclick="'+Safe.raw(af.remove)+'">'+esc(af.label)+'<span class="osb-pill-close">×</span></span>';
  }).join('');
  var filterItems = (cfg.filters||[]).map(function(f) {
    return '<div class="osb-row" onclick="'+Safe.raw(f.action)+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h14M6 10h8M9 14h2"/></svg>'+
      '<span>'+esc(f.label)+'</span>'+(f.active?'<svg viewBox="0 0 20 20" fill="currentColor"><path d="M7 10l2 2 4-4" stroke="white" stroke-width="2" fill="none"/></svg>':'')+
    '</div>';
  }).join('');
  var groupItems = (cfg.groupBys||[]).map(function(g) {
    return '<div class="osb-row" onclick="'+Safe.raw(g.action)+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="16" height="4" rx="1"/><rect x="2" y="10" width="16" height="4" rx="1"/><rect x="2" y="16" width="10" height="2" rx="1"/></svg>'+
      '<span>'+esc(g.label)+'</span>'+
    '</div>';
  }).join('');
  var sortItems = (cfg.sortBys||[]).map(function(s) {
    return '<div class="osb-row" onclick="'+Safe.raw(s.action)+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h12M6 10h8M8 14h4"/></svg>'+
      '<span>'+esc(s.label)+'</span>'+(s.active?'<span style="color:var(--A);font-size:11px">'+(s.dir==='asc'?'↑':'↓')+'</span>':'')+
    '</div>';
  }).join('');
  var dropdown = (filterItems||groupItems||sortItems) ? 
    '<div class="osb-dropdown" id="'+esc(id)+'-dd" style="display:none">'+
      (filterItems?'<div class="osb-dd-section"><div class="osb-dd-title">Filters</div>'+filterItems+'</div>':'') +
      (filterItems&&groupItems?'<div class="osb-sep"></div>':'')+
      (groupItems?'<div class="osb-dd-section"><div class="osb-dd-title">Group By</div>'+groupItems+'</div>':'') +
      (sortItems?(filterItems||groupItems?'<div class="osb-sep"></div>':'')+'<div class="osb-dd-section"><div class="osb-dd-title">Sort By</div>'+sortItems+'</div>':'') +
    '</div>' : '';
  return '<div class="act-filter-wrap" style="flex:1;min-width:200px">'+
    (afs.length?'<div class="act-filters mb2">'+pills+'</div>':'')+
    '<div class="osb-wrap" id="'+esc(id)+'">'+
      '<svg style="margin-left:9px;flex-shrink:0;color:var(--o-text3)" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="9" r="6"/><path d="M15 15l3 3"/></svg>'+
      '<input placeholder="'+esc(ph)+'" value="'+esc(val)+'" id="'+esc(id)+'-inp" '+
        'oninput="var _e=this;_osbDefer(_e,function(){(function(){'+Safe.raw(cfg.onInput)+'}).call(_e);})" '+
        'onkeydown="if(event.key===\'Escape\'){this.value=\'\';'+Safe.raw(cfg.onClear)+'}" '+
        'onfocus="var dd=document.getElementById(\''+Safe.js(id)+'-dd\');if(dd)dd.style.display=\'block\'" '+
        'onblur="setTimeout(function(){var dd=document.getElementById(\''+Safe.js(id)+'-dd\');if(dd)dd.style.display=\'none\'},200)" '+
      '>'+
      (val?'<button class="osb-btn" style="padding:0 8px" title="Clear" onclick="'+Safe.raw(cfg.onClear)+'">×</button>':'') +
      (dropdown?'<div class="osb-divider"></div><button class="osb-btn" id="'+esc(id)+'-dd-btn" '+
        'onfocus="var dd=document.getElementById(\''+Safe.js(id)+'-dd\');if(dd)dd.style.display=\'block\'" '+
        'onclick="var dd=document.getElementById(\''+Safe.js(id)+'-dd\');if(dd)dd.style.display=dd.style.display===\'none\'?\'block\':\'none\'">'+
        '<svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h14M6 10h8M9 14h2"/></svg> Filters'+
      '</button>':'') +
    '</div>'+
    dropdown+
  '</div>';
}


function rDash() {
  if (!DB.quotes) DB.quotes = [];
  if (!DB.invoices) DB.invoices = [];
  if (!DB.purchases) DB.purchases = [];
  var viewCost = _canViewCost();
  // All dashboard numbers come from one pure function (js/sales-utils.js, tested in tests/sales.test.js):
  // void quotes are ignored, won = won + invoiced, pipeline = draft + sent, markup is weighted.
  var D  = SalesUtils.dashStats(DB.quotes, invoiceAmountFor, quoteMarkupBasis);
  var St = D.byStatus;
  var invLive = _liveInvoices();
  var invTotal = invLive.reduce(function(s,i){return s+(+i.amount||0);},0);
  var pendingAmt = invLive.reduce(function(s,i){return s+SalesUtils.invoiceBalance(i);},0);
  var ab   = aB();
  var filled = Object.keys(DB.prices).length;
  var poss   = DB.products.length * ab.length;
  var avgM = D.avgMarkup;

  var pipe = [
    {k:'draft',    l:'Draft',    c:St.draft.count,    v:St.draft.value,    col:'var(--t2)'},
    {k:'sent',     l:'Sent',     c:St.sent.count,     v:St.sent.value,     col:'var(--B)'},
    {k:'won',      l:'Won',      c:St.won.count,      v:St.won.value,      col:'var(--T)'},
    {k:'lost',     l:'Lost',     c:St.lost.count,     v:St.lost.value,     col:'var(--R)'},
    {k:'invoiced', l:'Invoiced', c:invLive.length,    v:invTotal,          col:'var(--P)'}
  ];
  var recent = _liveQuotes().slice().sort(function(a,b){
    var x = String(b.updatedAt||b.savedAt||b.date||''), y = String(a.updatedAt||a.savedAt||a.date||'');
    return x < y ? -1 : x > y ? 1 : 0;
  }).slice(0,6);

  return `
  <!-- KPI ROW -->
  <div class="gr4 kpi-grid stagger-in" style="margin-bottom:20px">
    <div class="kpi" onclick="qFilter='all';go('quotes')" title="View all quotes" style="cursor:pointer">
      <div class="kpi-l">Total Quotes</div>
      <div class="kpi-v lg">${Safe.num(D.total,0)}</div>
      <div class="kpi-s">
        <span class="stat-chip">${St.sent.count} sent</span>
        <span class="stat-chip up">${Safe.num(D.wonCount,0)} won</span>
      </div>
    </div>
    <div class="kpi" onclick="qFilter='all';go('quotes')" title="Draft and sent quotes" style="cursor:pointer">
      <div class="kpi-l">Pipeline Value</div>
      <div class="kpi-v" style="color:var(--T)">₹${fmt(D.pipelineValue)}</div>
      <div class="kpi-s" style="margin-top:2px">
        <span class="stat-chip">${Safe.num(D.openCount,0)} open (draft + sent)</span>
      </div>
    </div>
    <div class="kpi" onclick="qFilter='won';go('quotes')" title="View won quotes" style="cursor:pointer">
      <div class="kpi-l">Won Revenue</div>
      <div class="kpi-v" style="color:var(--G)">₹${fmt(D.wonValue)}</div>
      <div class="kpi-s">
        <span class="stat-chip up">${Safe.num(D.wonCount,0)} order${D.wonCount!==1?'s':''}</span>
        <span class="stat-chip${D.winRate>=50?' up':''}" style="${D.winRate>=50?'':'background:var(--Rlt);color:var(--R)'}">${Safe.num(D.winRate,0)}% win</span>
      </div>
    </div>
    ${viewCost ? `
    <div class="kpi hl" onclick="go('quotes')" title="Weighted markup on cost: sent, won and invoiced quotes" style="cursor:pointer">
      <div class="kpi-l">Avg. Markup</div>
      <div class="kpi-v lg" style="color:var(--A)">${avgM===null?'—':fd(avgM,1)+'%'}</div>
      <div style="height:4px;background:var(--s3);border-radius:2px;margin-top:10px;overflow:hidden">
        <div style="height:100%;background:linear-gradient(90deg,var(--A),var(--Amd));border-radius:2px;width:${avgM===null?0:Math.max(0,Math.min(avgM/50*100,100))}%;transition:width .6s cubic-bezier(.16,1,.3,1)"></div>
      </div>
    </div>` : (_pageAllowed('invoices') ? `
    <div class="kpi hl" onclick="go('invoices')" title="Unpaid balance on invoices" style="cursor:pointer">
      <div class="kpi-l">Payments Pending</div>
      <div class="kpi-v lg" style="color:var(--A)">₹${fmt(pendingAmt)}</div>
      <div class="kpi-s"><span class="stat-chip">${invLive.length} invoice${invLive.length!==1?'s':''}</span></div>
    </div>` : `
    <div class="kpi hl" onclick="qFilter='sent';go('quotes')" title="Quotes sent and waiting for an answer" style="cursor:pointer">
      <div class="kpi-l">Waiting for Answer</div>
      <div class="kpi-v lg" style="color:var(--A)">${St.sent.count}</div>
      <div class="kpi-s"><span class="stat-chip">sent quotes</span></div>
    </div>`)}
  </div>

  <!-- PIPELINE + QUICK START -->
  <div class="gr2 mb4" style="gap:18px">

    <!-- Pipeline strip -->
    <div class="card" style="overflow:hidden">
      <div style="padding:13px 18px 0">
        <div class="flex ic jb mb0">
          <div class="fw7" style="font-size:13.5px">Quote Pipeline</div>
          <div style="font-size:11.5px;color:var(--t3)">${new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</div>
        </div>
      </div>
      <div class="pipeline" style="border-top:1px solid var(--bdr);margin-top:12px">
        ${pipe.map(function(pp){return `
          <div class="pipe" onclick="qFilter='${Safe.js(pp.k)}';go('quotes')">
            <div class="pipe-n" style="color:${Safe.css(pp.col)}">${Safe.num(pp.c,0)}</div>
            <div class="pipe-l">${esc(pp.l)}</div>
            <div class="pipe-v">₹${fmt(pp.v)}</div>
          </div>`;}).join('')}
      </div>
    </div>

    <!-- Quick start -->
    <div class="card p4">
      <div class="sh mb3"><h3>Quick Start</h3></div>
      <div class="flex col g2">
        <div>
          <span class="lbl">Box Template</span>
          <select id="qs-t">
            <option value="">-- Select template --</option>
            ${[...new Set(DB.boms.map(function(b){return b.cat||'Other';}))].map(function(cat){
              var filtered=DB.boms.filter(function(b){return b.cat===cat&&(b.items||[]).length>0;});
              if(!filtered.length)return '';
              return '<optgroup label="── '+esc(cat)+' ──">'+filtered.map(function(b){return '<option value="'+esc(b.id)+'">'+esc(b.n)+'</option>';}).join('')+'</optgroup>';
            }).join('')}
          </select>
        </div>
        <div class="gr2" style="gap:8px">
          <div>
            <span class="lbl">Brand</span>
            <select id="qs-b"><option value="">Default</option>${aB().map(function(b){return '<option value="'+esc(b.id)+'">'+esc(b.n)+'</option>';}).join('')}</select>
          </div>
          ${_userCan('view_cost') ? `<div>
            <span class="lbl">Markup %</span>
            <input type="number" id="qs-m" min="0" max="80" class="finp tx-r" style="text-align:right" placeholder="${Safe.num(coMarkupDefault(),20)}" value="${Safe.num(coMarkupDefault(),20)}">
          </div>` : `<input type="hidden" id="qs-m" value="${Safe.num(coMarkupDefault(),20)}">`}
        </div>
        <button class="bA" onclick="quickStart()" style="width:100%;justify-content:center;padding:9px">${svgIcon('box',15)}&nbsp;Generate BOM &amp; Start</button>
        <div class="dv" style="margin:2px 0"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button class="sm" onclick="newQuote()" style="justify-content:center">${svgIcon('doc',14)}&nbsp;Empty BOM</button>
          <button class="sm" onclick="go('quotes')" style="justify-content:center">${svgIcon('invoice',14)}&nbsp;All Quotes</button>
          <button class="sm" onclick="go('price')" style="justify-content:center">${svgIcon('chart',14)}&nbsp;Prices</button>
          <button class="sm" onclick="go('masters')" style="justify-content:center">${svgIcon('box',14)}&nbsp;Masters</button>
        </div>
      </div>
    </div>
  </div>

  <!-- PRICE COVERAGE + RECENT QUOTES -->
  <div class="gr2 mb4" style="gap:18px">
    <!-- Price Coverage -->
    <div class="card p4">
      <div class="sh mb3">
        <h3>Price Coverage</h3>
        <button class="sm bG" onclick="go('price')" style="margin-left:auto">Open</button>
      </div>
      ${[...new Set(DB.products.map(function(pp){return pp.cat;}))].map(function(cat){
        var pr=DB.products.filter(function(pp){return pp.cat===cat;});
        var act=Object.keys(DB.prices).filter(function(k){return pr.some(function(pp){return k.endsWith('_'+pp.id);});}).length;
        var tot=pr.length*ab.length;
        var pct=tot?(act/tot*100):0;
        return '<div class="mb3">'+
          '<div class="flex jb" style="font-size:12px;margin-bottom:5px">'+
            '<span class="fw6">'+esc(cat)+'</span>'+
            '<span style="color:var(--t3);font-size:11px">'+act+'/'+tot+'</span>'+
          '</div>'+
          '<div class="prog"><div class="prog-fill" style="width:'+pct.toFixed(0)+'%;background:'+(pct>70?'var(--T)':pct>40?'var(--A)':'var(--R)')+'"></div></div>'+
        '</div>';
      }).join('')}
      <div style="font-size:11.5px;color:var(--t3);margin-top:4px">${filled} prices · ${(poss?filled/poss*100:0).toFixed(1)}% coverage</div>
    </div>

    <!-- Recent Quotes -->
    <div class="card" style="overflow:hidden">
      <div class="flex ic jb" style="padding:13px 18px;border-bottom:1px solid var(--bdr)">
        <div class="fw7" style="font-size:13.5px">Recent Quotes</div>
        <button class="sm bG" onclick="go('quotes')">All quotes</button>
      </div>
      ${recent.length ? `
      <div class="rt-wrap"><table>
        <thead><tr>
          <th style="width:100px">Quote</th>
          <th>Customer</th>
          <th style="width:110px;text-align:right">Total ₹</th>
          <th style="width:90px">Status</th>
        </tr></thead>
        <tbody class="hov">
          ${recent.map(function(q){return '<tr onclick="editQ(this.dataset.id)" data-id="'+esc(q.id)+'" style="cursor:pointer">'+
            '<td><span class="mono fw7 tx-A" style="font-size:12.5px">'+esc(q.qno)+'</span></td>'+
            '<td><div class="fw6" style="font-size:13px">'+esc(q.customer||'—')+'</div><div class="tx-xs tx-m">'+esc(q.title)+'</div></td>'+
            '<td class="mono tx-r fw7" style="color:var(--T);font-size:13px">₹'+fmt(invoiceAmountFor(q))+'</td>'+
            '<td>'+stBadge('quote',q.status)+'</td>'+
          '</tr>';}).join('')}
        </tbody>
      </table></div></div>` :
      `<div class="empty" style="padding:32px 20px"><div class="empty-ico" style="display:flex;justify-content:center;opacity:.45">${svgIcon('doc',30)}</div><div class="fw6" style="font-size:13.5px">No quotes yet</div><div class="tx-xs tx-m" style="margin-top:4px">Quotes you save will show up here.</div><button class="sm bA mt3" onclick="newQuote()">+ New Estimate</button></div>`}
    </div>
  </div>

  <!-- ANALYTICS + ACTIVITY -->
  <div class="gr2" style="gap:18px">
    <div class="card" style="overflow:hidden">
      <div style="padding:13px 18px;border-bottom:1px solid var(--bdr)">
        <span style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Analytics</span>
      </div>
      <div style="padding:16px 18px;display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px">
        <div class="dash-chart-wrap card-link" onclick="go('quotes')" title="View all quotes">
          <div class="dash-chart-title">Value by status</div>
          <canvas id="cv-pipeline" width="300" height="130" role="img" aria-label="Pipeline chart"></canvas>
        </div>
        <div class="dash-chart-wrap card-link" onclick="qFilter='won';go('quotes')" title="View won quotes">
          <div class="dash-chart-title">Win Rate</div>
          <canvas id="cv-donut" width="130" height="130" role="img" aria-label="Win rate donut"></canvas>
        </div>
        <div class="dash-chart-wrap">
          <div class="dash-chart-title">Won, last 6 months</div>
          <canvas id="cv-monthly" width="140" height="130" role="img" aria-label="Monthly revenue"></canvas>
        </div>
      </div>
    </div>

    <!-- Activity -->
    <div class="card p4">
      <div class="sh mb3"><h3>Recent Activity</h3></div>
      <div style="max-height:260px;overflow-y:auto">
        ${(DB.activity&&DB.activity.length) ? (DB.activity||[]).slice(0,14).map(function(a){
          return '<div class="act-item">'+
            '<div style="width:7px;height:7px;border-radius:50%;background:var(--A);flex-shrink:0;margin-top:6px"></div>'+
            '<div><div style="font-size:12.5px;color:var(--t0);line-height:1.5">'+esc(a.msg)+'</div><div class="tx-xs tx-m">'+esc(a.ts||'')+'</div></div>'+
          '</div>';
        }).join('') : '<div style="color:var(--t3);font-size:13px">No activity yet</div>'}
      </div>
    </div>
  </div>`;
}



function quickStart() {
  const tid = document.getElementById('qs-t').value;
  const bid = document.getElementById('qs-b').value;
  var mgn = parseFloat(document.getElementById('qs-m').value);
  if (!tid) { toast('Select a box type first', 'warning'); return; }
  if (!newQuote()) return;
  BLD.margin = isNaN(mgn) ? coMarkupDefault() : Math.max(0, Math.min(80, mgn));
  // Ensure at least one BOM entry for quickStart
  if(!BLD.boms||!BLD.boms.length) BLD.boms=[newBomEntry('BOM 1')];
  loadTmpl(tid);
  var qbom=activeBOM();
  if (bid && qbom) (qbom.items||[]).forEach(function(i){i.bid=bid;i.cr=null;i.rate=gP(i.bid,i.pid);});
  BLD.step = 2;
  go('build');
  _warnUnpriced(qbom, bid);
}
/* How many rows of a BOM have no price (rate 0) for the chosen brand: they would quote at 0, so say it (QA 1, Q1-8). */
function _warnUnpriced(bom, bid) {
  var items = (bom && bom.items) || [], n = items.filter(function(i){ return !(effRate(i) > 0); }).length;
  if (!n) return 0;
  var b = bid ? gB(bid) : null;
  toast(n + ' of ' + items.length + ' row' + (items.length !== 1 ? 's' : '') + ' ' + (n === 1 ? 'has' : 'have') + ' no price' + (b ? ' for ' + b.n : '') + ' and will quote at ₹0: set the rates or pick another brand', 6000, 'warning');
  return n;
}

function stepNav(n) {
  if (n > 1 && !BLD.boms.some(function(b){return (b.items||[]).length>0;})) { toast(' Load a template or add items first'); return; }
  BLD.step = n;
  go('build');
}

// STEP 1 — Template Selection

function rBreak(rows) {
  if (!rows || !rows.length || !_userCan('view_cost')) return '';
  const cats = {};
  rows.forEach(r => { const p=gPr(r.pid); const c=p?p.cat:'Other'; cats[c]=(cats[c]||0)+r.tot; });
  const tot = Object.values(cats).reduce((a,b)=>a+b,0);
  if (!tot) return '';
  const cols = ['#c8700a','#0b6960','#1848a0','#6b21a8','#0e7490','#b31818'];
  return `<div class="dv"></div><div class="tx-xs fw7 tx-m mb2">COST BREAKDOWN</div>
  ${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v],i)=>`<div class="br-r">
    <div style="width:7px;height:7px;border-radius:50%;background:${Safe.css(cols[i%cols.length])};flex-shrink:0"></div>
    <div class="f1 tx-xs" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c)}</div>
    <div class="br-bar"><div class="br-fill" style="width:${(v/tot*100).toFixed(0)}%;background:${Safe.css(cols[i%cols.length])}"></div></div>
    <div class="mono" style="font-size:11px;min-width:58px;text-align:right">₹${fmt(v)}</div>
  </div>`).join('')}`;
}


// STEP 3 — Pricing & Terms


/* ══════════════════════════════════════════════════════
   QUOTES
══════════════════════════════════════════════════════ */
const STATUSES = ['draft','sent','won','lost','invoiced'];          // filter chips (void is shown with "Show void")
const EDITABLE_STATUSES = ['draft','sent','won','lost'];              // invoiced is set by Invoice, void by Void
const ST_COL   = QUOTE_ST_CLASS;

function _ensureCounters() {
  if (!DB.counters || typeof DB.counters !== 'object') DB.counters = {};
  if (!(DB.counters.quote >= 0)) DB.counters.quote = 0;
  if (!DB.counters.invoice || typeof DB.counters.invoice !== 'object') DB.counters.invoice = {};
  SalesUtils.migrateQuoteCounters(DB.counters, _quotePrefix());     // one counter per quote prefix (counters.quoteBy)
  return DB.counters;
}
function _nowIso() { return new Date().toISOString(); }
function _userName() { return (CURRENT_USER && CURRENT_USER.name) || 'You'; }

function rQuotes() {
  var viewCost = _canViewCost(), canAdmin = _canSalesAdmin();
  var f = (qFilter === 'all' || STATUSES.indexOf(qFilter) >= 0) ? qFilter : 'all';
  var _qs = String(qSearch || '').toLowerCase().trim();
  var _qPSz = 25;
  var voidCount = DB.quotes.filter(function(q){return q.status==='void';}).length;
  var visible = DB.quotes.filter(function(q){ return qShowVoid || q.status !== 'void'; });
  var list = visible.filter(function(q){ return f==='all' || q.status===f; })
    .filter(function(q){
      if (!_qs) return true;
      return [q.qno,q.customer,q.project,q.title,q.site,q.status].join(' ').toLowerCase().includes(_qs);
    })
    .sort(function(a,b){
      var c;
      if (qSortCol === 'qno') c = SalesUtils.compareQuoteNo(a.qno, b.qno);
      else if (qSortCol === 'final') c = invoiceAmountFor(a) - invoiceAmountFor(b);
      else if (qSortCol === 'customer') { var x = String(a.customer||'').toLowerCase(), y = String(b.customer||'').toLowerCase(); c = x<y?-1:x>y?1:0; }
      else { var av = String(a.date||'')+'|'+String(a.savedAt||''), bv = String(b.date||'')+'|'+String(b.savedAt||''); c = av<bv?-1:av>bv?1:0; }
      return qSortDir * c;
    });
  var totV = list.reduce(function(s,q){return s+(q.status==='void'?0:invoiceAmountFor(q));},0);
  var totalPages = Math.max(1,Math.ceil(list.length/_qPSz));
  qPage = Math.max(0, Math.min(qPage, totalPages-1));
  var pageList = list.slice(qPage*_qPSz, (qPage+1)*_qPSz);
  var _ea = rExpiryAlerts();
  var arrow = function(col){ return qSortCol===col ? (qSortDir>0?' ▲':' ▼') : ''; };

  var chips = ['all'].concat(STATUSES).map(function(s){
    var cnt = s==='all' ? visible.length : visible.filter(function(q){return q.status===s;}).length;
    return '<button class="sm'+(f===s?' on':'')+'" onclick="qFilter=\''+Safe.js(s)+'\';qPage=0;go(\'quotes\')">'+esc(stLabel(s))+' ('+cnt+')</button>';
  }).join('');
  var voidBtn = '<button class="sm'+(qShowVoid?' on':'')+'" onclick="qShowVoid=!qShowVoid;qPage=0;go(\'quotes\')" title="Include voided quotes in the list">Show void ('+voidCount+')</button>';

  var rows = pageList.map(function(q){
    var isVoid = q.status === 'void';
    var statusCell;
    if (canAdmin && EDITABLE_STATUSES.indexOf(q.status) >= 0) {
      statusCell = '<select class="tag '+Safe.attr(Object.prototype.hasOwnProperty.call(ST_COL,q.status)?ST_COL[q.status]:'st-draft')+'" aria-label="Status of '+esc(q.qno)+'" data-id="'+esc(q.id)+'" '+
        'style="border:none;background:transparent;font-size:11px;font-weight:700;cursor:pointer;padding:2px 0" onchange="updQSt(this.dataset.id,this.value)">'+
        EDITABLE_STATUSES.map(function(s){return '<option value="'+esc(s)+'"'+(q.status===s?' selected':'')+'>'+esc(stLabel(s))+'</option>';}).join('')+
        '</select>';
    } else {
      statusCell = '<span title="'+esc(isVoid ? 'Voided'+(q.voidReason?': '+q.voidReason:'') : '')+'">'+stBadge('quote', q.status)+'</span>';
    }
    var acts = '';
    if (!isVoid) acts += iconBtn('edit','Edit','editQ',q.id);
    if (isVoid && _isAdmin()) acts += iconBtn('restore','Restore this voided quote','restoreQuote',q.id,'bG');
    acts += iconBtn('print','Print','printQ',q.id,'bT');
    acts += iconBtn('share','Share','shareQuote',q.id);
    acts += iconBtn('clone','Clone','cloneQuote',q.id);
    acts += iconBtn('note','Notes','openNotes',q.id);
    if (canAdmin && !isVoid) acts += iconBtn('cart','Purchase list','genPur',q.id);
    if (canAdmin && q.status==='won') acts += iconBtn('invoice','Create invoice','createInv',q.id,'bB');
    if (q.status==='invoiced' && _pageAllowed('invoices')) acts += iconBtn('invoice','View invoice','viewQuoteInvoice',q.id,'bB');
    if (canAdmin && !isVoid) acts += iconBtn('void','Void quote','voidQuote',q.id,'bR');
    if (!canAdmin && _canDeleteDraft(q)) acts += iconBtn('void','Delete my draft','hardDeleteDraft',q.id,'bR');
    return '<tr class="hov" data-qid="'+esc(q.id)+'"'+(isVoid?' style="opacity:.6"':'')+'>'+
      '<td><span class="mono fw7 tx-A" style="font-size:13px'+(isVoid?';text-decoration:line-through':'')+'">'+esc(q.qno)+'</span>'+(isVoid?'':expiryBadge(q))+'</td>'+
      '<td><div class="fw6" style="font-size:13px">'+esc(q.customer||'—')+'</div><div class="tx-xs tx-m">'+esc(q.project||'')+'</div></td>'+
      '<td style="font-size:13px">'+esc(q.title)+'</td>'+
      '<td style="font-size:12px;color:var(--t2)">'+esc(q.date||'')+'</td>'+
      '<td class="mono tx-r fw7" style="font-size:13px;color:var(--T)">₹'+fmtm(invoiceAmountFor(q))+'</td>'+
      (viewCost?'<td class="mono tx-r" style="font-size:12.5px;color:var(--A);font-weight:600">'+esc(q.margin===undefined||q.margin===null?'—':q.margin+'%')+'</td>':'')+
      '<td class="mono tx-r" style="font-size:11.5px;color:var(--t3)">'+(q.discount?esc(q.discount)+'%':'—')+'</td>'+
      '<td>'+statusCell+'</td>'+
      '<td><div class="flex g1">'+acts+'</div></td>'+
    '</tr>';
  }).join('');

  return (_ea||'') +
  '<div class="flex ic g2 mb3" style="flex-wrap:wrap">'+
    '<input id="q-search" type="search" placeholder="Search quotes…" aria-label="Search quotes" value="'+esc(qSearch||'')+'" '+
      'oninput="qSearch=this.value;qPage=0;_osbDefer(this,function(){go(\'quotes\')})" '+
      'onkeydown="if(event.key===\'Escape\'){qSearch=\'\';this.value=\'\';go(\'quotes\');}" '+
      'style="width:220px;flex-shrink:0;padding:8px 12px;border:1.5px solid var(--bdr);border-radius:8px;font-size:13px;font-family:var(--ft);background:var(--sf);color:var(--t0)" autocomplete="off" spellcheck="false">'+
    '<div class="flex g1" style="flex-wrap:wrap">'+chips+voidBtn+'</div>'+
    '<div class="act-btns" style="margin-left:auto">'+
      '<span class="tx-xs tx-m">'+list.length+' quote'+(list.length!==1?'s':'')+'</span>'+
      '<span class="tag tT mono fw7" style="font-size:13px">₹'+fmt(totV)+'</span>'+
    '</div>'+
  '</div>'+
  (list.length===0 ?
    '<div class="empty card p4">'+
      '<div class="empty-ico" style="display:flex;justify-content:center;opacity:.45">'+svgIcon('doc',30)+'</div>'+
      '<div class="fw6">'+(f!=='all'||_qs?'No matching quotes':'No quotes yet')+'</div>'+
      (_qs?'<div class="tx-sm mt2">No results for <b>'+esc(_qs)+'</b></div>':'')+
      ((f!=='all'||_qs)?'<button class="sm mt3" onclick="qFilter=\'all\';qSearch=\'\';go(\'quotes\')">Clear filters</button> ':'')+
      '<button class="sm bA mt3" onclick="newQuote()">+ New Estimate</button>'+
    '</div>' :
  '<div class="rt-wrap"><table>'+
    '<thead><tr>'+
      '<th style="width:105px;cursor:pointer" onclick="qSortCol=\'qno\';qSortDir*=-1;qPage=0;go(\'quotes\')">Quote #'+esc(arrow('qno'))+'</th>'+
      '<th style="width:160px;cursor:pointer" onclick="qSortCol=\'customer\';qSortDir*=-1;qPage=0;go(\'quotes\')">Customer'+esc(arrow('customer'))+'</th>'+
      '<th>Title</th>'+
      '<th style="width:96px;cursor:pointer" onclick="qSortCol=\'savedAt\';qSortDir*=-1;qPage=0;go(\'quotes\')">Date'+esc(arrow('savedAt'))+'</th>'+
      '<th style="width:110px;text-align:right;cursor:pointer" onclick="qSortCol=\'final\';qSortDir*=-1;qPage=0;go(\'quotes\')">Amount ₹'+esc(arrow('final'))+'</th>'+
      (viewCost?'<th style="width:72px;text-align:right">Markup</th>':'')+
      '<th style="width:52px;text-align:right">Disc</th>'+
      '<th style="width:100px">Status</th>'+
      '<th style="width:190px">Actions</th>'+
    '</tr></thead>'+
    '<tbody id="pm-tbody">'+rows+'</tbody>'+
  '</table></div>'+
  (totalPages>1 ? '<div style="display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;background:var(--bg2);border-top:1px solid var(--bd2)">'+
    '<button class="sm" onclick="qPage=Math.max(0,qPage-1);go(\'quotes\')" '+(qPage===0?'disabled':'')+'>&#x2039; Prev</button>'+
    '<span style="font-size:12px;color:var(--t2)">'+(qPage+1)+' of '+totalPages+' &nbsp;&bull;&nbsp; '+list.length+' quotes</span>'+
    '<button class="sm" onclick="qPage=Math.min('+(totalPages-1)+',qPage+1);go(\'quotes\')" '+(qPage>=totalPages-1?'disabled':'')+'>Next &#x203A;</button>'+
  '</div>' : ''));
}


function updQSt(id, st) {
  if (!_needSalesAdmin()) { go('quotes'); return; }
  var q = _byId(DB.quotes, id); if (!q) return;
  st = SalesUtils.normStatus(st);
  if (EDITABLE_STATUSES.indexOf(st) < 0 || EDITABLE_STATUSES.indexOf(q.status) < 0) {
    toast('Use Create invoice / Void quote for that change', 'warning'); go('quotes'); return;
  }
  var oldSt = q.status;
  if (oldSt === st) return;
  q.status = st;
  if (st === 'won') { if (!q.wonAt) q.wonAt = today(); } else { delete q.wonAt; }   // wonAt drives the monthly chart
  q.updatedAt = _nowIso();
  log('Quote ' + q.qno + ': ' + oldSt + ' → ' + st);
  if (st === 'won') toast(q.qno + ' marked won — use the invoice button to bill it', 3500, 'success');
  else if (st === 'lost') toast(q.qno + ' marked lost', 2800, 'error');
  else toast(q.qno + ' → ' + st);
  persistDB();
  _updateCounts();
  go(PAGE === 'dash' ? 'dash' : 'quotes');
}

/* ── Void instead of delete (D-DEL) ───────────────────────────────── */
// Small reusable "reason" dialog (void quote / invoice / purchase list)
function _moFooter(html) {
  var mf = document.getElementById('mo-f');
  if (mf) { mf.innerHTML = html; mf.setAttribute('data-custom', '1'); }
}
function _reasonDialog(o) {
  openMo(o.title,
    '<div style="font-size:13px;line-height:1.55;margin-bottom:10px">'+Safe.raw(o.intro)+'</div>'+   /* markup built by the callers: every name inside went through esc() */
    '<label class="lbl" for="reason-txt">'+esc(o.label||'Reason (required)')+'</label>'+
    '<textarea id="reason-txt" rows="3" maxlength="300" style="width:100%;padding:8px 10px;border:1px solid var(--bdr);border-radius:6px;font-family:inherit;font-size:13px;background:var(--s0);color:var(--t0)" placeholder="'+esc(o.ph||'Why is this being voided?')+'"></textarea>',
    function() {
      var r = String((document.getElementById('reason-txt')||{}).value || '').trim();
      if (!r) { toast('Please enter a reason', 'warning'); return; }
      closeMo();
      o.onOk(r);
    });
  _moFooter('<button class="sm" onclick="'+Safe.raw(o.cancelAction||'closeMo()')+'">Cancel</button>'+Safe.raw(o.extra||'')+'<button class="bA" onclick="moOk()">'+esc(o.okLabel||'Void')+'</button>');
}
function _infoDialog(title, html) {
  openMo(title, '<div style="font-size:13px;line-height:1.6">'+html+'</div>', null);
  _moFooter('<button class="bA" onclick="closeMo()">Close</button>');
}
function _quoteInvoices(q) { return (DB.invoices||[]).filter(function(i){ return _eqId(i.qid, q.id); }); }

function voidQuote(id) {
  if (!_needSalesAdmin()) return;
  var q = _byId(DB.quotes, id);
  if (!q || q.status === 'void') return;
  var chk = SalesUtils.quoteVoidCheck(q, DB.invoices, DB.purchases);      // rules are in js/sales-utils.js (tested)
  if (!chk.ok && chk.reason === 'paid') {
    var paid = chk.invoice;
    _infoDialog('Cannot void ' + q.qno,
      'Invoice <b>' + esc(paid.no) + '</b> already has <b>₹' + fmt2(SalesUtils.invoicePaid(paid)) + '</b> received' +
      (SalesUtils.invoiceStatus(paid) === 'paid' ? ' (fully paid)' : ' (part paid)') + '.<br>' +
      'A quote with a paid or part-paid invoice cannot be voided. The invoice and its payments must stay on record.');
    return;
  }
  if (!chk.ok && chk.reason === 'received') {
    _infoDialog('Cannot void ' + q.qno,
      'The purchase list for <b>' + esc(q.qno) + '</b> already has <b>' + Safe.num(chk.received,0) + '</b> unit' + (chk.received === 1 ? '' : 's') + ' received.<br>' +
      'Goods that were received cannot be voided with the quote. If the received quantities were entered by mistake, set them back to 0 on the Purchase page first.');
    return;
  }
  if (!chk.ok) return;
  var invs = chk.invoices, purs = chk.purchases;
  var neverInvoiced = _quoteInvoices(q).length === 0;
  var canDelete = q.status === 'draft' && neverInvoiced && !purs.length;
  var intro = 'Void quote <b>' + esc(q.qno) + '</b> (' + esc(q.customer || 'no customer') + ', ₹' + fmt(invoiceAmountFor(q)) + ')?<br>' +
    'It stays in the list marked <i>void</i>, and the number is never reused.' +
    (invs.length ? '<br>Its unpaid invoice <b>' + Safe.raw(invs.map(function(i){return esc(i.no);}).join(', ')) + '</b> will be voided too.' : '') +
    (purs.length ? '<br>' + purs.length + ' purchase list' + (purs.length>1?'s':'') + ' will be voided too.' : '');
  _reasonDialog({
    title: 'Void quote', intro: intro, okLabel: 'Void quote',
    extra: canDelete ? '<button class="sm bR" data-id="'+esc(q.id)+'" onclick="hardDeleteDraft(this.dataset.id)" title="Draft that was never invoiced: remove it completely">Delete permanently</button>' : '',
    onOk: function(reason) { _doVoidQuote(q, reason); }
  });
}
function _voidInvoiceRec(inv, reason) {
  inv.void = true; inv.voidReason = reason; inv.voidedAt = _nowIso(); inv.voidedBy = _userName();
  inv.status = 'void'; inv.updatedAt = _nowIso();
}
function _doVoidQuote(q, reason) {
  q.prevStatus = q.status;        // Restore puts the quote back to this status
  q.status = 'void'; q.voidReason = reason; q.voidedAt = _nowIso(); q.voidedBy = _userName(); q.updatedAt = _nowIso();
  // records voided together with the quote carry voidedWithQuote, so Restore brings back exactly those
  _quoteInvoices(q).forEach(function(i){ if (!i.void) { _voidInvoiceRec(i, 'Quote ' + q.qno + ' voided: ' + reason); i.voidedWithQuote = q.id; log('Invoice voided: ' + i.no); } });
  (DB.purchases||[]).forEach(function(p){ if (_eqId(p.qid, q.id) && !p.void) { p.void = true; p.voidReason = 'Quote ' + q.qno + ' voided: ' + reason; p.voidedAt = _nowIso(); p.voidedWithQuote = q.id; } });
  _updateCounts();
  log('Voided quote ' + q.qno + ' — ' + reason);
  persistDB();
  toast(q.qno + ' voided', 2500);
  go('quotes');
}
function _isAdmin() { return typeof _userCan === 'function' && _userCan('manage_users'); }
function _clearVoid(rec) { SalesUtils.clearVoid(rec); }
// Restore a voided quote (admin only): back to the status it had, number kept, with the invoice and purchase lists voided with it.
function restoreQuote(id) {
  if (!_isAdmin()) { toast('Only an administrator can restore a voided quote', 'warning'); return; }
  var q = _byId(DB.quotes, id); if (!q) return;
  var plan = SalesUtils.restoreQuotePlan(q, DB.invoices, DB.purchases);
  if (!plan.ok) { toast(plan.error, 'warning'); return; }
  var also = (plan.invoice ? ' Invoice ' + plan.invoice.no + ' comes back too.' : '') + (plan.purchases.length ? ' ' + plan.purchases.length + ' purchase list' + (plan.purchases.length > 1 ? 's' : '') + ' come back too.' : '');
  if (!confirm('Restore ' + q.qno + ' as "' + plan.status + '"?' + also)) return;
  var was = q.voidReason;
  q.status = plan.status; delete q.prevStatus; delete q.voidReason; delete q.voidedAt; delete q.voidedBy;
  q.restoredAt = _nowIso(); q.restoredBy = _userName(); q.updatedAt = _nowIso();
  if (plan.invoice) { _clearVoid(plan.invoice); _syncInv(plan.invoice); log('Invoice restored: ' + plan.invoice.no); }
  plan.purchases.forEach(function(p){ _clearVoid(p); p.updatedAt = _nowIso(); });
  log('Restored quote ' + q.qno + ' as ' + plan.status + (was ? ' (was void: ' + was + ')' : ''));
  _updateCounts(); persistDB();
  toast(q.qno + ' restored (' + plan.status + ')', 3000);
  go('quotes');
}
// Restore a voided invoice (admin only) when its quote is live and has no other live invoice. The number is kept.
function restoreInvoice(id) {
  if (!_isAdmin()) { toast('Only an administrator can restore a voided invoice', 'warning'); return; }
  var inv = _byId(DB.invoices, id); if (!inv) return;
  var q = _byId(DB.quotes, inv.qid);
  var chk = SalesUtils.restoreInvoiceCheck(inv, q, DB.invoices);
  if (!chk.ok) { toast(chk.error, 'warning'); return; }
  if (!confirm('Restore invoice ' + inv.no + '? Quote ' + q.qno + ' becomes "invoiced" again.')) return;
  var was = inv.voidReason;
  _clearVoid(inv); _syncInv(inv);
  q.status = 'invoiced'; if (!q.wonAt) q.wonAt = today(); q.updatedAt = _nowIso();
  log('Restored invoice ' + inv.no + (was ? ' (was void: ' + was + ')' : ''));
  toast(inv.no + ' restored', 2500);
  _refreshInvoiceViews(inv);
  closeMo();
}
// Only a DRAFT that never had an invoice (and no purchase list) can be removed completely.
function hardDeleteDraft(id) {
  var q = _byId(DB.quotes, id);
  if (!q) return;
  if (!_canSalesAdmin() && !_canDeleteDraft(q)) { toast('You can delete only draft quotes you created', 'warning'); return; }
  if (q.status !== 'draft' || _quoteInvoices(q).length || (DB.purchases||[]).some(function(p){ return _eqId(p.qid, q.id); })) {
    toast('Only a draft quote that never had an invoice can be deleted', 'warning'); return;
  }
  if (!confirm('Delete draft ' + q.qno + ' permanently? This cannot be undone.\nThe number ' + q.qno + ' will not be used again.')) return;
  _ensureCounters();
  SalesUtils.noteQuoteSaved(DB.counters, DB.quotes, _quotePrefix(), q.qno, q.id, !!q.qnoManual);   // an issued AUTO number stays used
  DB.quotes = DB.quotes.filter(function(x){ return !_eqId(x.id, q.id); });
  closeMo();
  _updateCounts();
  log('Deleted draft ' + q.qno);
  persistDB();
  go('quotes');
}

function genPur(qid) {
  if (!_needSalesAdmin()) return;
  const q = _byId(DB.quotes, qid); if(!q) return;
  if (q.status === 'void') { toast('This quote is void', 'warning'); return; }
  if(q.status==='draft'||q.status==='lost'){if(!confirm('Generate PO from "'+q.status+'" quote?'))return;}
  if (DB.purchases && DB.purchases.find(function(p){return _eqId(p.qid, qid) && !p.void;})) { toast('Purchase list exists for '+q.qno); go('purchase'); return; }
  /* Quantity to buy = item qty x BOM qty (x5 boxes needs 5x the parts). Cost rate comes from the quote's
     frozen snapshot (cr override or frozen rate), not today's price matrix. Same product+brand+rate lines merge. */
  var boms = (q.boms && q.boms.length) ? q.boms : [{qty:1, items:(q.items||[])}];
  var consolidated = {};
  var order = [];
  boms.forEach(function(bom){
    var bq = Math.max(1, Math.round(+bom.qty) || 1);
    (bom.items||[]).forEach(function(it){
      var rate = effRate(it);
      var key = it.pid + '~~' + it.bid + '~~' + rate;
      var add = round2((+it.qty || 0) * bq);
      if (consolidated[key]) consolidated[key].qty = round2(consolidated[key].qty + add);
      else {
        var p = gPr(it.pid), b = gB(it.bid);
        consolidated[key] = { id: uid(), pid: it.pid, bid: it.bid, qty: add, pRate: rate, rcvd: 0, note: '',
          n: p ? p.n : String(it.pid), tech: p ? (p.spec || '') : '', make: b ? b.n : '' };
        order.push(key);
      }
    });
  });
  const items = order.map(function(k){ return consolidated[k]; });
  DB.purchases.unshift({ id:uid(), qid:q.id, qno:q.qno, customer:q.customer,
    title:q.title, date:today(), status:'pending', items, createdAt:_nowIso() });
  _updateCounts();
  log('Purchase list: ' + q.qno + ' — ' + q.customer);
  toast('Purchase list created'); persistDB();
  go('purchase');
}

// pending / partial / complete from the RECEIVED QUANTITY against the ordered quantity (a half-received line is partial, QA 2, Q2-L1)
function _purStatus(pur) { return SalesUtils.purchaseProgress(pur).status; }
/* Small status badges next to a purchase list's own badge. "Quote changed": the quote was saved with different items after this list was made. */
function poBadges(po) {
  return (po && po.quoteChanged && !po.void)
    ? '<span class="badge badge-warn" title="The quote was changed after this purchase list was made. Check the quantities; void this list and generate a new one if needed.">Quote changed</span>'
    : '';
}
// item / brand names for a purchase line (the list copies ids; names come from the masters)
function _purItemName(it) { var p = gPr(it.pid); return (p && p.n) || it.n || it.pid || '—'; }
function _purItemBrand(it) { var b = gB(it.bid); return (b && b.n) || it.make || it.bid || '—'; }
function _purItemSpec(it) { var p = gPr(it.pid); return (p && p.spec) || it.tech || ''; }

function rPurchase() {
  var viewCost = _canViewCost(), canAdmin = _canSalesAdmin();
  var _ps  = purSearch || '';
  var _pf  = purFilter || 'all';
  var voidCount = DB.purchases.filter(function(p){return p.void;}).length;

  if (!DB.purchases.length) return '<div class="empty card p4">'+
    '<div class="empty-ico" style="display:flex;justify-content:center;opacity:.45">'+svgIcon('cart',34)+'</div>'+
    '<div class="empty-title">No purchase lists</div>'+
    '<div class="empty-sub">Go to Quotes and click the cart icon on any quote to auto-generate a purchase list.</div>'+
    '<button class="sm bT mt3" onclick="go(\'quotes\')">View Quotes</button></div>';

  var afs = [];
  if (_ps) afs.push({label:'Search: '+_ps, remove:"purSearch='';go('purchase')"});
  if (_pf!=='all') afs.push({label:'Status: '+_pf, remove:"purFilter='all';go('purchase')"});
  if (purShowVoid) afs.push({label:'Showing void', remove:"purShowVoid=false;go('purchase')"});

  var searchBar = _osbHtml({
    id:'pur-osb', val:_ps, placeholder:'Search quote, customer, item…',
    onInput:"purSearch=this.value;go('purchase')",
    onClear:"purSearch='';go('purchase')",
    activeFilters:afs,
    filters:[
      {label:'Pending',  action:"purFilter='pending';go('purchase')",  active:_pf==='pending'},
      {label:'Partial',  action:"purFilter='partial';go('purchase')",  active:_pf==='partial'},
      {label:'Complete', action:"purFilter='complete';go('purchase')", active:_pf==='complete'},
      {label:'Show void ('+voidCount+')', action:"purShowVoid=!purShowVoid;go('purchase')", active:purShowVoid},
    ],
    sortBys:[
      {label:'Newest First', action:"purSort='date';purSortDir=-1;go('purchase')", active:purSort==='date', dir:'desc'},
      {label:'Customer A→Z', action:"purSort='customer';purSortDir=1;go('purchase')", active:purSort==='customer'},
      {label:'Total ↓',      action:"purSort='total';purSortDir=-1;go('purchase')",   active:purSort==='total'},
    ]
  });
  var _tot = function(pur){ return (pur.items||[]).reduce(function(s,i){return s+(+(i.qty)||0)*(+(i.pRate||i.rate)||0);},0); };

  var list = DB.purchases.filter(function(pur){
    if (pur.void && !purShowVoid) return false;
    if (_pf!=='all' && _purStatus(pur)!==_pf) return false;
    if (_ps) {
      var hay = (pur.qno||'')+' '+(pur.customer||'')+' '+(pur.title||'');
      (pur.items||[]).forEach(function(i){hay+=' '+_purItemName(i)+' '+_purItemBrand(i);});
      if (!hay.toLowerCase().includes(_ps.toLowerCase())) return false;
    }
    return true;
  }).sort(function(a,b){
    var c;
    if (purSort==='customer') { var x=String(a.customer||'').toLowerCase(), y=String(b.customer||'').toLowerCase(); c=x<y?-1:x>y?1:0; }
    else if (purSort==='total') c = _tot(a)-_tot(b);
    else { var da=String(a.date||'')+'|'+String(a.createdAt||''), db=String(b.date||'')+'|'+String(b.createdAt||''); c=da<db?-1:da>db?1:0; }
    return purSortDir*c;
  });

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<span class="list-count">'+list.length+(list.length!==DB.purchases.length?' of '+DB.purchases.length:'')+' lists</span>'+
  '</div>';

  var cards = list.length ? list.map(function(pur){
    var items = pur.items || [];
    var tc   = _tot(pur);
    var prog = SalesUtils.purchaseProgress(pur);
    var rcvd = Safe.num(prog.linesDone, 0);
    var pct  = prog.pct;
    var stCls = pur.void?'badge-neu':prog.status==='complete'?'badge-ok':prog.status==='pending'?'badge-neu':'badge-info';
    var stTxt = pur.void?'Void':prog.status==='complete'?'Complete':prog.status==='pending'?'Pending':'Partial ('+pct+'%)';
    var pid = esc(pur.id);
    return '<div class="card mb3"'+(pur.void?' style="opacity:.65"':'')+'>'+
      '<div class="pur-card-hdr">'+
        '<div style="flex:1;min-width:0">'+
          '<div class="flex ic g2 mb1">'+
            '<span class="mono fw8 tA" style="font-size:14px">'+esc(pur.qno)+'</span>'+
            '<span class="tag">'+items.length+' items</span>'+
            '<span class="badge '+stCls+'">'+stTxt+'</span>'+Safe.raw(poBadges(pur))+
          '</div>'+
          '<div class="pur-card-meta">'+esc(pur.customer||'—')+' · '+esc(pur.title||'—')+' · '+esc(pur.date||'')+(pur.void&&pur.voidReason?' · '+esc(pur.voidReason):'')+'</div>'+
          '<div class="pur-progress">'+
            '<div class="pur-prog-bar"><div class="pur-prog-fill" style="width:'+pct+'%;background:'+(pct===100?'var(--ok)':'var(--A)')+'"></div></div>'+
            '<span style="font-size:11px;font-weight:700;color:'+(pct===100?'var(--ok)':pct===0?'var(--o-text3)':'var(--A)')+'">'+rcvd+'/'+items.length+' received</span>'+
            (viewCost?'<span class="mono fw7 tT" style="margin-left:auto">₹'+fmtm(tc)+'</span>':'')+
          '</div>'+
        '</div>'+
        '<div class="act-btns" style="flex-shrink:0">'+
          (viewCost?'<button class="sm bT" data-id="'+pid+'" onclick="printPO(this.dataset.id)" aria-label="Print purchase order">'+svgIcon('print',13)+' Print PO</button>':'')+
          (canAdmin&&!pur.void?iconBtn('void','Void purchase list','voidPurchase',pur.id,'bR'):'')+
        '</div>'+
      '</div>'+
      '<div class="tbl-scroll">'+
      '<table class="mod-table" style="font-size:12.5px">'+
        '<thead><tr><th>#</th><th>Item</th><th>Make / Brand</th><th>Spec</th><th class="td-c">Qty</th>'+(viewCost?'<th class="td-num">Rate</th><th class="td-num">Total</th>':'')+'<th class="td-c">Rcvd</th><th class="td-c">Update</th></tr></thead>'+
        '<tbody>'+items.map(function(it,ii){
          var done = +(it.rcvd||0)>=(+(it.qty)||1);
          var rate = +(it.pRate||it.rate)||0;
          return '<tr style="'+(done?'opacity:.6':'')+'">'+
            '<td class="td-c tx-m tx-xs">'+(ii+1)+'</td>'+
            '<td><div class="fw6">'+esc(_purItemName(it))+'</div></td>'+
            '<td class="tx-sm">'+esc(_purItemBrand(it))+'</td>'+
            '<td class="tx-xs tx-m">'+esc(_purItemSpec(it)||'—')+'</td>'+
            '<td class="td-c mono fw7">'+esc(it.qty)+'</td>'+
            (viewCost?'<td class="td-num tx-sm">₹'+fmtm(rate)+'</td>'+
            '<td class="td-num fw7">₹'+fmtm(round2((+(it.qty)||0)*rate))+'</td>':'')+
            '<td class="td-c"><span class="badge '+(done?'badge-ok':'badge-neu')+'">'+esc(String(it.rcvd||0))+'/'+esc(it.qty)+'</span></td>'+
            '<td class="td-c">'+
              (pur.void?'<span class="tx-xs tx-m">—</span>':!canAdmin?'<span class="tx-xs tx-m" title="Only admin and manager can update received quantities">read only</span>':
              '<input type="number" min="0" max="'+esc(it.qty)+'" value="'+esc(it.rcvd||0)+'" aria-label="Received quantity" data-id="'+pid+'" data-ii="'+ii+'" style="width:52px;text-align:center;padding:3px 4px;border:1px solid var(--o-border);border-radius:3px;font-size:12px" '+
              'onchange="setPurRcvd(this.dataset.id,+this.dataset.ii,this.value)">')+
            '</td>'+
          '</tr>';
        }).join('')+
        (viewCost?'<tr style="background:var(--o-surface2)"><td colspan="6" style="text-align:right;padding:8px 12px;font-weight:700;font-size:12.5px;color:var(--o-text3)">Total</td>'+
          '<td class="td-num fw8 tA">₹'+fmtm(tc)+'</td><td colspan="2"></td></tr>':'')+
        '</tbody>'+
      '</table></div>'+
    '</div>';
  }).join('') : '<div class="empty card p4"><div class="fw6">No matching purchase lists</div>'+
    '<button class="sm mt3" onclick="purSearch=\'\';purFilter=\'all\';purShowVoid=false;go(\'purchase\')">Clear filters</button></div>';

  return '<div class="mod-wrap">'+toolbar+cards+'</div>';
}

function setPurRcvd(id, ii, val) {
  if (!_needSalesAdmin()) { go('purchase'); return; }
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void || !pur.items[ii]) return;
  var it = pur.items[ii];
  /* decimals for measured units (m, kg ...), whole numbers otherwise; never above the ordered quantity (QA 1, Q1-10) */
  var n = parseFloat(val); if (!isFinite(n) || n < 0) n = 0;
  n = qtyIsDecimal(it.pid) ? round2(n) : Math.round(n);
  var ordered = +it.qty || 0;
  if (n > ordered) { n = ordered; toast('Received cannot be more than ordered (' + ordered + ')', 'warning'); }
  it.rcvd = n;
  pur.updatedAt = _nowIso();
  persistDB(); go('purchase');
}
function voidPurchase(id) {
  if (!_needSalesAdmin()) return;
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void) return;
  var cv = SalesUtils.canVoidPurchase(pur);                  // goods already received: blocked
  if (!cv.ok) {
    _infoDialog('Cannot void this purchase list',
      'The purchase list for <b>' + esc(pur.qno) + '</b> has <b>' + Safe.num(cv.received,0) + '</b> unit' + (cv.received === 1 ? '' : 's') + ' received.<br>' +
      'A list with received goods stays on record. If the received quantities were entered by mistake, set them back to 0 first.');
    return;
  }
  _reasonDialog({
    title: 'Void purchase list',
    intro: 'Void the purchase list for <b>' + esc(pur.qno) + '</b> (' + esc(pur.customer||'—') + ')? It stays on record, marked void.',
    okLabel: 'Void purchase list',
    onOk: function(reason) {
      pur.void = true; pur.voidReason = reason; pur.voidedAt = _nowIso(); pur.updatedAt = _nowIso();
      log('Voided purchase list ' + pur.qno + ' — ' + reason);
      _updateCounts(); persistDB(); go('purchase');
    }
  });
}


function printPO(id) {
  if (!_needPage('purchase')) return;
  const pur = DB.purchases.find(p=>p.id==id); if(!pur) return;
  function line(it){ return round2((+it.qty||0)*(+(it.pRate!==undefined?it.pRate:it.rate)||0)); }
  const tot = round2(pur.items.reduce((s,i)=>s+line(i),0));
  const rows = pur.items.map((it,i)=>{
    const p=gPr(it.pid), b=gB(it.bid);
    const name = it.n || (p?p.n:it.pid), spec = it.tech || (p?p.spec:''), brand = it.make || (b?b.n:'');
    const rate = +(it.pRate!==undefined?it.pRate:it.rate)||0;
    return '<tr><td>'+(i+1)+'</td><td style="font-weight:600">'+esc(name)+'</td><td style="font-size:10px">'+esc(spec||'')+'</td><td>'+esc(brand||'—')+'</td>'+
      '<td style="text-align:center">'+esc(String(it.qty))+'</td><td style="text-align:right">₹'+fmtm(rate)+'</td>'+
      '<td style="text-align:right;font-weight:600">₹'+fmtm(line(it))+'</td><td>'+esc(it.vendor||'—')+'</td><td>'+esc(it.poNote||it.note||'')+'</td></tr>';
  }).join('');
  var poCss = 'body{font-family:'+PRINT_FONT+';font-size:11.5px;padding:22px;max-width:940px;margin:0 auto;color:#1c1810}'+
  'table{width:100%;border-collapse:collapse;margin:10px 0}th{background:#f0ede6;padding:6px 8px;font-size:10.5px;border:1px solid #d8d3c8;font-weight:700}'+
  'td{padding:5px 8px;border:1px solid #e8e4dc}td:last-child,th:last-child{padding-right:12px}'+printBreakCss()+'@media print{button{display:none}body{padding:0}}';
  var poBody =
  '<h2 style="color:#c8700a;margin:0 0 4px">'+esc(CO.name||'MY SOLAR')+' — PURCHASE ORDER</h2>'+
  '<p style="color:#7a705e;font-size:11px;margin-bottom:12px">For Quote: '+esc(pur.qno)+' · '+esc(pur.title||'')+' · '+esc(pur.customer||'—')+' · '+esc(pur.date||'')+'</p>'+
  '<table><thead><tr><th>#</th><th>Component</th><th>Spec</th><th>Brand</th><th>Qty</th><th>Rate ₹</th><th>Total ₹</th><th>Vendor</th><th>Note</th></tr></thead><tbody>'+
  rows+
  '<tr class="net" style="background:#fdf0e0;font-weight:700"><td colspan="6" style="text-align:right">TOTAL</td><td style="text-align:right">₹'+fmtm(tot)+'</td><td colspan="2"></td></tr>'+
  '</tbody></table>'+
  '<button onclick="window.print()" style="margin-top:12px;padding:8px 18px;background:#c8700a;color:#fff;border:none;cursor:pointer;border-radius:5px"> Print</button>';
  _openPrintWindow('PO-' + (pur.qno == null ? '' : pur.qno), poCss, poBody, ' Popup blocked — allow popups in browser settings');
}

/* ══════════════════════════════════════════════════════
   INVOICES
══════════════════════════════════════════════════════ */
function _invFor(q) { return _quoteInvoices(q).filter(function(i){ return !i.void; })[0]; }

function createInv(qid) {
  if (!_needSalesAdmin()) return;
  const q = _byId(DB.quotes, qid); if(!q) return;
  if (q.status === 'void') { toast('This quote is void', 'warning'); return; }
  // One live invoice per quote
  var existing = _invFor(q);
  if (existing) {
    toast('Invoice ' + existing.no + ' already exists for this quote');
    go('invoices');
    return;
  }
  if (q.status !== 'won') { toast('Mark the quote as Won before invoicing', 'warning'); return; }
  var amount = invoiceAmountFor(q);
  if (!(amount > 0)) { toast('The quote total is ₹0 — nothing to invoice', 'warning'); return; }
  // Number: INV/<financial year>/<seq>. Counter lives with the company data, only grows, void keeps its number.
  _ensureCounters();
  var date = today();
  var fy = SalesUtils.financialYear(date);
  var n = SalesUtils.nextInvoiceNo(DB.counters.invoice, fy, DB.invoices);
  DB.counters.invoice[fy] = n.seq;
  var inv = { id:uid(), no:n.no, fy:fy, qid:q.id, qno:q.qno, customer:q.customer, title:q.title,
    date:date, dueDate:SalesUtils.defaultDueDate(date, 15), amount:amount, payments:[], status:'unpaid', note:'',
    quoteSavedAt:q.savedAt||'',            // the quote content this invoice was made from (a later save makes Restore refuse, QA 2, Q2-H5)
    createdAt:_nowIso(), updatedAt:_nowIso() };
  /* the invoice carries the quote's saved snapshot (sell prices, BOM qty, freight, discount, GST, round-off) for printing */
  var _snap = quoteView(q, {useStored:true});
  inv.totals = _snap.totals; inv.boms = _snap.boms;
  DB.invoices.unshift(inv);
  q.status = 'invoiced'; if (!q.wonAt) q.wonAt = date; q.updatedAt = _nowIso();
  _updateCounts();
  log('Invoice: ' + inv.no + ' — ' + q.customer + ' — ₹' + fmtm(amount));
  toast('Invoice ' + inv.no + ' created');
  persistDB();
  go('invoices');
}
function viewQuoteInvoice(qid) {
  if (!_needPage('invoices')) return;
  var q = _byId(DB.quotes, qid); if (!q) return;
  var inv = _invFor(q) || _quoteInvoices(q)[0];
  if (!inv) { toast('No invoice found for ' + q.qno, 'warning'); return; }
  go('invoices');
  openInvoice(inv.id);
}

function _syncInv(inv) { inv.status = SalesUtils.invoiceStatus(inv); inv.updatedAt = _nowIso(); }
// what to show for an invoice: derived status, plus overdue computed now
function _invView(inv) {
  var st = SalesUtils.invoiceStatus(inv), t = today();
  return { status: st, paid: SalesUtils.invoicePaid(inv), balance: SalesUtils.invoiceBalance(inv),
           overdue: SalesUtils.isOverdue(inv, t), overdueDays: SalesUtils.overdueDays(inv, t) };
}
function _invBadges(v) {
  return stBadge('invoice', v.status) + (v.overdue ? ' <span class="badge badge-err" title="Past due date">Overdue '+Safe.num(v.overdueDays,0)+'d</span>' : '');
}

function rInvoices() {
  var canAdmin = _canSalesAdmin();
  var _invF = invFilter || 'all', _invS = invSearch || '';
  var voidCount = DB.invoices.filter(function(i){return i.void;}).length;
  var live = _liveInvoices();
  var views = {}; DB.invoices.forEach(function(i){ views[i.id] = _invView(i); });

  if (!DB.invoices.length) return '<div class="empty card p4">'+
    '<div class="empty-ico" style="display:flex;justify-content:center;opacity:.45">'+svgIcon('invoice',34)+'</div>'+
    '<div class="empty-title">No invoices yet</div>'+
    '<div class="empty-sub">Mark a quote as Won, then generate an invoice from Quotes.</div>'+
    '<button class="sm bT mt3" onclick="go(\'quotes\')">View Quotes</button></div>';

  // Pending = sum of balances, Received = sum of payments (void invoices are left out)
  var pending  = live.reduce(function(s,i){return s+views[i.id].balance;},0);
  var received = live.reduce(function(s,i){return s+views[i.id].paid;},0);
  var overdueL = live.filter(function(i){return views[i.id].overdue;});
  var overdueAmt = overdueL.reduce(function(s,i){return s+views[i.id].balance;},0);
  var paidCount = live.filter(function(i){return views[i.id].status==='paid';}).length;

  var kpiRow = '<div class="kpi-row-4">'+
    '<div class="kpi"><div class="kpi-l">Total Invoices</div><div class="kpi-v">'+live.length+'</div><div class="kpi-s"><span class="stat-chip up">'+paidCount+' paid</span></div></div>'+
    '<div class="kpi"><div class="kpi-l">Pending</div><div class="kpi-v" style="color:var(--warn)">₹'+fmt2(pending)+'</div><div class="kpi-s"><span class="stat-chip warn">balance due</span></div></div>'+
    '<div class="kpi"><div class="kpi-l">Received</div><div class="kpi-v" style="color:var(--ok)">₹'+fmt2(received)+'</div><div class="kpi-s"><span class="stat-chip up">collected</span></div></div>'+
    '<div class="kpi"><div class="kpi-l">Overdue</div><div class="kpi-v '+(overdueL.length?'tR':'')+'">'+overdueL.length+'</div>'+(overdueL.length?'<div class="kpi-s"><span class="stat-chip down">₹'+fmt2(overdueAmt)+'</span></div>':'')+'</div>'+
  '</div>';

  var afs = [];
  if (_invF!=='all') afs.push({label:'Status: '+_invF, remove:"invFilter='all';go('invoices')"});
  if (_invS)         afs.push({label:'Search: '+_invS, remove:"invSearch='';go('invoices')"});
  if (invShowVoid)   afs.push({label:'Showing void', remove:"invShowVoid=false;go('invoices')"});

  var searchBar = _osbHtml({
    id:'inv-osb', val:_invS, placeholder:'Search invoice no, customer, quote…',
    onInput:"invSearch=this.value;go('invoices')",
    onClear:"invSearch='';go('invoices')",
    activeFilters:afs,
    filters:[
      {label:'Unpaid',  action:"invFilter='unpaid';go('invoices')",  active:_invF==='unpaid'},
      {label:'Partial', action:"invFilter='partial';go('invoices')", active:_invF==='partial'},
      {label:'Paid',    action:"invFilter='paid';go('invoices')",    active:_invF==='paid'},
      {label:'Overdue', action:"invFilter='overdue';go('invoices')", active:_invF==='overdue'},
      {label:'Show void ('+voidCount+')', action:"invShowVoid=!invShowVoid;go('invoices')", active:invShowVoid},
    ],
    groupBys:[],
    sortBys:[
      {label:'Date (Newest)', action:"invSort='date';invSortDir=-1;go('invoices')",   active:invSort==='date'&&invSortDir===-1, dir:'desc'},
      {label:'Date (Oldest)', action:"invSort='date';invSortDir=1;go('invoices')",    active:invSort==='date'&&invSortDir===1,  dir:'asc'},
      {label:'Amount ↓',      action:"invSort='amount';invSortDir=-1;go('invoices')", active:invSort==='amount', dir:'desc'},
      {label:'Due date',      action:"invSort='dueDate';invSortDir=1;go('invoices')", active:invSort==='dueDate', dir:'asc'},
      {label:'Customer A→Z',  action:"invSort='customer';invSortDir=1;go('invoices')",active:invSort==='customer'},
    ]
  });

  var inScope = DB.invoices.filter(function(i){ return invShowVoid || !i.void; });
  var tabs = '<div class="inv-tabs mb2">'+
    ['all','unpaid','partial','paid','overdue'].map(function(s){
      var cnt = s==='all' ? inScope.length : s==='overdue' ? inScope.filter(function(i){return views[i.id].overdue;}).length : inScope.filter(function(i){return views[i.id].status===s;}).length;
      return '<button class="inv-tab'+(_invF===s?' on':'')+'" onclick="invFilter=\''+Safe.js(s)+'\';go(\'invoices\')">'+esc(stLabel(s))+' ('+cnt+')</button>';
    }).join('')+'</div>';

  var invList = inScope.filter(function(i){
    var v = views[i.id];
    if (_invF==='overdue') { if (!v.overdue) return false; }
    else if (_invF!=='all' && v.status!==_invF) return false;
    if (_invS && ![(i.no||''),(i.customer||''),(i.qno||''),(i.title||'')].join(' ').toLowerCase().includes(_invS.toLowerCase())) return false;
    return true;
  }).sort(function(a,b){
    var av, bv;
    if (invSort==='amount') { av=+a.amount||0; bv=+b.amount||0; }
    else if (invSort==='customer') { av=String(a.customer||'').toLowerCase(); bv=String(b.customer||'').toLowerCase(); }
    else if (invSort==='dueDate') { av=String(a.dueDate||''); bv=String(b.dueDate||''); }
    else { av=String(a.date||'')+'|'+String(a.createdAt||''); bv=String(b.date||'')+'|'+String(b.createdAt||''); }
    return invSortDir*(av<bv?-1:av>bv?1:0);
  });

  var tableRows = invList.length ? invList.map(function(inv){
    var v = views[inv.id], id = esc(inv.id);
    return '<tr onclick="openInvoice(this.dataset.id)" data-id="'+id+'" style="cursor:pointer'+(inv.void?';opacity:.6':'')+'">'+
      '<td><span class="mono fw7 tx-A"'+(inv.void?' style="text-decoration:line-through"':'')+'>'+esc(inv.no||inv.id)+'</span><div class="tx-xs tx-m">'+esc(inv.date||'')+'</div></td>'+
      '<td><div class="fw6">'+esc(inv.customer||'—')+'</div><div class="tx-xs tx-m">'+esc(inv.qno||'')+(inv.title?' · '+esc(inv.title):'')+'</div></td>'+
      '<td class="td-num fw7">₹'+fmt2(inv.amount||0)+'</td>'+
      '<td class="td-num">₹'+fmt2(v.paid)+'</td>'+
      '<td class="td-num fw7">₹'+fmt2(v.balance)+'</td>'+
      '<td class="td-c">'+_invBadges(v)+'</td>'+
      '<td class="tx-sm tx-m">'+esc(inv.dueDate||'—')+'</td>'+
      '<td class="td-c" style="white-space:nowrap">'+
        ((canAdmin && (v.status==='unpaid'||v.status==='partial'))?'<button class="xs bG" data-id="'+id+'" onclick="event.stopPropagation();markInvoicePaid(this.dataset.id)" title="Add a payment for the full balance" aria-label="Mark invoice paid">'+svgIcon('check',13)+' Mark Paid</button> ':'')+
        '<button class="xs" data-id="'+id+'" onclick="event.stopPropagation();printInv(this.dataset.id)" title="Print" aria-label="Print invoice">'+svgIcon('print')+'</button>'+
      '</td>'+
    '</tr>';
  }).join('') :
  '<tr><td colspan="8" class="empty" style="padding:28px">'+
    '<div class="empty-ico" style="display:flex;justify-content:center;opacity:.45">'+svgIcon('invoice',28)+'</div><div class="empty-title">No matching invoices</div>'+
    ((afs.length||_invF!=='all')?'<button class="sm bG mt2" onclick="invFilter=\'all\';invSearch=\'\';invShowVoid=false;go(\'invoices\')">Clear filters</button>':'')+
  '</td></tr>';

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<span class="list-count">'+invList.length+(invList.length!==DB.invoices.length?' of '+DB.invoices.length:'')+' invoices</span>'+
    '<button class="sm" onclick="exportInvoicesCSV()" title="Export" aria-label="Export invoices to CSV">'+svgIcon('doc',13)+'</button>'+
  '</div>';

  return '<div class="mod-wrap">'+kpiRow+tabs+toolbar+
    '<div class="card" style="overflow:hidden"><div class="tbl-scroll">'+
      '<table class="mod-table">'+
        '<thead><tr>'+
          '<th>Invoice #</th><th>Customer / Quote</th>'+
          '<th class="td-num">Amount</th><th class="td-num">Paid</th><th class="td-num">Balance</th><th class="td-c">Status</th>'+
          '<th>Due</th><th class="td-c">Actions</th>'+
        '</tr></thead>'+
        '<tbody>'+tableRows+'</tbody>'+
      '</table></div></div></div>';
}

/* ── Invoice detail (formatted view, payments, void) ───────────────── */
var _openInvId = null;
var PAY_MODES = ['Cash','UPI','Bank Transfer','Cheque','Card','Other'];

function _invDetailHtml(inv) {
  var v = _invView(inv), canAdmin = _canSalesAdmin(), id = esc(inv.id);
  var q = _byId(DB.quotes, inv.qid);
  var kv = function(label, val) { return '<div><div class="tx-xs tx-m" style="text-transform:uppercase;letter-spacing:.04em">'+esc(label)+'</div><div class="fw6" style="font-size:13.5px;margin-top:2px">'+Safe.raw(val)+'</div></div>'; };   // val is markup built at the call sites (esc() on every value)
  // a payment is never deleted: a REVERSAL (negative line with a note) cancels it. Both stay visible.
  var pays = (inv.payments||[]).map(function(p){
    var rev = SalesUtils.isReversal(p), reversed = !rev && !!SalesUtils.reversalOf(inv, p);
    var tag = rev ? ' <span class="badge badge-err">Reversal</span>' : reversed ? ' <span class="badge badge-neu">Reversed</span>' : '';
    // REVIEW-accepted: amtStyle is one of three constant style attributes chosen from the payment's reversal state
    var amtStyle = rev ? ' style="color:var(--err)"' : reversed ? ' style="text-decoration:line-through;opacity:.6"' : '';
    return '<tr'+(rev?' style="background:var(--s1)"':'')+'>'+
      '<td>'+esc(p.date||'')+'</td><td>'+esc(p.mode||'')+tag+'</td><td class="tx-sm">'+esc(p.note||'')+'</td>'+
      '<td class="td-num fw7"'+amtStyle+'>'+(rev?'−':'')+'₹'+fmt2(Math.abs(+p.amount||0))+'</td>'+
      '<td class="td-c">'+((canAdmin&&!inv.void&&!rev&&!reversed)?'<button class="xs bR" data-id="'+esc(id)+'" data-pid="'+esc(p.id)+'" onclick="reversePayment(this.dataset.id,this.dataset.pid)" title="Reverse this payment (a note is required)" aria-label="Reverse payment">'+svgIcon('restore',13)+' Reverse</button>':'')+'</td>'+
    '</tr>';
  }).join('');
  var payForm = (canAdmin && !inv.void && v.balance > 0) ?
    '<div style="margin-top:14px;padding:12px;border:1px solid var(--bdr);border-radius:8px;background:var(--s1)">'+
      '<div class="fw7 tx-sm mb2">Add payment</div>'+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px">'+
        '<div><label class="lbl" for="pay-date">Date</label><input id="pay-date" type="date" class="finp" value="'+esc(today())+'"></div>'+
        '<div><label class="lbl" for="pay-amt">Amount ₹</label><input id="pay-amt" type="number" min="0" step="0.01" class="finp" value="'+v.balance.toFixed(2)+'"></div>'+
        '<div><label class="lbl" for="pay-mode">Mode</label><select id="pay-mode" class="finp">'+PAY_MODES.map(function(m){return '<option>'+esc(m)+'</option>';}).join('')+'</select></div>'+
        '<div><label class="lbl" for="pay-note">Note</label><input id="pay-note" class="finp" maxlength="120" placeholder="Reference / cheque no."></div>'+
      '</div>'+
      '<div style="margin-top:10px"><button class="bA sm" data-id="'+esc(id)+'" onclick="addInvPayment(this.dataset.id)">Add payment</button></div>'+
    '</div>' : '';
  return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">'+
      '<span class="mono fw8" style="font-size:17px;color:var(--A)">'+esc(inv.no)+'</span>'+_invBadges(v)+
    '</div>'+
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px 18px;margin-bottom:14px">'+
      kv('Customer', esc(inv.customer||'—'))+
      kv('Quote', esc(inv.qno||'—'))+
      kv('Project / Title', esc(inv.title||'—'))+
      kv('Invoice date', esc(inv.date||'—'))+
      kv('Due date', (canAdmin&&!inv.void) ? '<input type="date" class="finp" style="padding:3px 6px" value="'+esc(inv.dueDate||'')+'" data-id="'+esc(id)+'" onchange="setInvDue(this.dataset.id,this.value)" aria-label="Due date">' : esc(inv.dueDate||'—'))+
    '</div>'+
    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">'+
      '<div class="card p3" style="text-align:center"><div class="tx-xs tx-m">Invoice amount</div><div class="mono fw8" style="font-size:16px">₹'+fmt2(inv.amount)+'</div></div>'+
      '<div class="card p3" style="text-align:center"><div class="tx-xs tx-m">Received</div><div class="mono fw8" style="font-size:16px;color:var(--ok)">₹'+fmt2(v.paid)+'</div></div>'+
      '<div class="card p3" style="text-align:center"><div class="tx-xs tx-m">Balance</div><div class="mono fw8" style="font-size:16px;color:'+(v.balance>0?'var(--warn)':'var(--ok)')+'">₹'+fmt2(v.balance)+'</div></div>'+
    '</div>'+
    '<div class="fw7 tx-sm mb2">Payments ('+(inv.payments||[]).length+')</div>'+
    ((inv.payments||[]).length ?
      '<div class="tbl-scroll"><table class="mod-table" style="font-size:12.5px"><thead><tr><th>Date</th><th>Mode</th><th>Note</th><th class="td-num">Amount</th><th></th></tr></thead><tbody>'+pays+'</tbody></table></div>' :
      '<div class="tx-sm tx-m" style="padding:8px 0">No payments recorded yet.</div>')+
    payForm+
    (inv.void ? '<div class="notice" style="margin-top:12px"><b>Void</b>'+(inv.voidReason?': '+esc(inv.voidReason):'')+(inv.voidedAt?' ('+esc(String(inv.voidedAt).slice(0,10))+(inv.voidedBy?', '+esc(inv.voidedBy):'')+')':'')+'. The number '+esc(inv.no)+' is kept and will not be reused.</div>' : '');
}
function openInvoice(id) {
  if (!_needPage('invoices')) return;
  var inv = _byId(DB.invoices, id); if (!inv) return;
  _openInvId = inv.id;
  var canAdmin = _canSalesAdmin();
  openMo('Invoice ' + inv.no, _invDetailHtml(inv), null);
  _moFooter('<button class="sm" onclick="closeMo()">Close</button>'+
    '<button class="sm" data-id="'+esc(inv.id)+'" onclick="printInv(this.dataset.id)">'+svgIcon('print',13)+' Print</button>'+
    ((canAdmin && !inv.void) ? '<button class="sm bR" data-id="'+esc(inv.id)+'" onclick="voidInvoice(this.dataset.id)">'+svgIcon('void',13)+' Void invoice</button>' : '')+
    ((inv.void && _isAdmin()) ? '<button class="sm bG" data-id="'+esc(inv.id)+'" onclick="restoreInvoice(this.dataset.id)">'+svgIcon('restore',13)+' Restore invoice</button>' : ''));
  setTimeout(function(){ var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='640px'; }, 30);
}
function _refreshInvoiceViews(inv) {
  persistDB();
  _updateCounts();
  if (_openInvId !== null && _eqId(_openInvId, inv.id) && document.getElementById('mo').classList.contains('on')) {
    var b = document.getElementById('mo-b'); if (b) b.innerHTML = _invDetailHtml(inv);
  }
  if (PAGE === 'invoices') go('invoices');
  if (PAGE === 'dash') go('dash');
}
function addInvPayment(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var date = (document.getElementById('pay-date')||{}).value || today();
  var amt  = SalesUtils.round2((document.getElementById('pay-amt')||{}).value);
  var mode = (document.getElementById('pay-mode')||{}).value || 'Other';
  var note = String((document.getElementById('pay-note')||{}).value || '').trim();
  var chk  = SalesUtils.checkPayment(inv, amt);
  if (!chk.ok) { toast(chk.error + (chk.balance !== undefined ? ' (₹' + fmt2(chk.balance) + ')' : ''), 'warning'); return; }
  inv.payments = inv.payments || [];
  inv.payments.push({ id:SalesUtils.nextPaymentId(inv), date:date, amount:amt, mode:mode, note:note, by:_userName() });   // id unique inside the invoice
  _syncInv(inv);
  log('Payment ₹' + fmt2(amt) + ' on ' + inv.no + ' (' + inv.status + ')');
  toast('Payment of ₹' + fmt2(amt) + ' recorded' + (inv.status === 'paid' ? ' — invoice paid' : ''));
  _refreshInvoiceViews(inv);
}
// Reverse a recorded payment: adds a negative line (note required, admin / manager). Nothing is deleted.
function reversePayment(id, pid) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var pre = SalesUtils.buildReversal(inv, pid, 'check', today(), _userName());
  if (!pre.ok) { toast(pre.error, 'warning'); return; }
  var p = SalesUtils.findPayment(inv, pid);
  _reasonDialog({
    title: 'Reverse payment',
    intro: 'Reverse the payment of <b>₹' + fmt2(p.amount) + '</b> (' + esc(p.date || '') + ', ' + esc(p.mode || '') + ') on invoice <b>' + esc(inv.no) + '</b>?<br>' +
      'The payment stays on record; a negative line cancels it and the balance goes back up.',
    label: 'Note (required)', ph: 'Why is it reversed? e.g. cheque bounced, entered twice', okLabel: 'Reverse payment',
    cancelAction: 'closeMo();openInvoice(_openInvId)',
    onOk: function(note) {
      var r = SalesUtils.buildReversal(inv, pid, note, today(), _userName());
      if (!r.ok) { toast(r.error, 'warning'); openInvoice(inv.id); return; }
      inv.payments.push(r.entry);
      _syncInv(inv);
      log('Payment reversed on ' + inv.no + ': ₹' + fmt2(p.amount) + ' — ' + r.entry.note);
      toast('Payment of ₹' + fmt2(p.amount) + ' reversed');
      _refreshInvoiceViews(inv);
      openInvoice(inv.id);
    }
  });
}
function markInvoicePaid(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  var bal = SalesUtils.invoiceBalance(inv);
  if (!(bal > 0)) { toast('Invoice is already paid'); return; }
  inv.payments = inv.payments || [];
  inv.payments.push({ id:SalesUtils.nextPaymentId(inv), date:today(), amount:bal, mode:'Other', note:'Marked paid', by:_userName() });
  _syncInv(inv);
  log('Invoice ' + inv.no + ' marked paid (₹' + fmt(bal) + ')');
  toast('Invoice ' + inv.no + ' marked paid');
  _refreshInvoiceViews(inv);
}
function setInvDue(id, val) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) { toast('Pick a valid due date', 'warning'); return; }
  inv.dueDate = val; inv.updatedAt = _nowIso();
  _refreshInvoiceViews(inv);
}
function voidInvoice(id) {
  if (!_needSalesAdmin()) return;
  var inv = _byId(DB.invoices, id); if (!inv || inv.void) return;
  if (SalesUtils.invoicePaid(inv) > 0) {
    _infoDialog('Cannot void ' + inv.no,'This invoice has <b>₹' + fmt2(SalesUtils.invoicePaid(inv)) + '</b> received. An invoice with money received cannot be voided; reverse the payments first if they were entered by mistake.');
    return;
  }
  _reasonDialog({
    title: 'Void invoice',
    intro: 'Void invoice <b>' + esc(inv.no) + '</b> (' + esc(inv.customer||'—') + ', ₹' + fmt(inv.amount) + ')? The number stays on record and is never reused. The quote goes back to Won.',
    okLabel: 'Void invoice',
    onOk: function(reason) {
      _voidInvoiceRec(inv, reason);
      var q = _byId(DB.quotes, inv.qid);
      if (q && q.status === 'invoiced' && !_invFor(q)) { q.status = 'won'; q.updatedAt = _nowIso(); }
      log('Voided invoice ' + inv.no + ' — ' + reason);
      _refreshInvoiceViews(inv);
      toast(inv.no + ' voided', 2500);
    }
  });
}


/* Invoice print: built from the invoice's saved snapshot (sell prices, BOM qty, freight, discount, GST, round off).
   Falls back to the linked quote's snapshot; never reads live cost rates or today's price matrix. */
function printInv(id) {
  if (!_needPage('invoices')) return;
  var inv = DB.invoices.find(function(i){return i.id==id;}); if(!inv) return;
  var q   = _byId(DB.quotes, inv.qid);

  var boms = null, T = null;
  if (inv.boms && inv.boms.length && inv.totals) { boms = inv.boms; T = inv.totals; }
  else if (q) { var qv = quoteView(q, {useStored:true}); boms = qv.boms; T = qv.totals; }

  var tableHtml;
  if (boms && T) {
    tableHtml = '<div class="sec-hdr" style="margin-top:0">Invoice</div>' + priceTableHtml(boms, T) +
      '<div style="height:18px"></div>' + detailHtml(boms, T, 'Annexure — Component Detail');
  } else {
    /* old invoice without a snapshot: only the amount is known */
    tableHtml = '<div class="sec-hdr" style="margin-top:0">Invoice Summary</div><div class="sec-body"><table><tbody>' +
      '<tr style="background:#c8700a"><td style="padding:14px 18px;color:#fff;font-weight:800;font-size:15px">INVOICE TOTAL</td>' +
      '<td style="padding:14px 18px;text-align:right;font-family:monospace;font-size:22px;font-weight:900;color:#fff">₹' + fmtm(inv.amount) + '</td></tr></tbody></table></div>';
  }

  var body =
    '<div class="pg">' +
    printCoHeader() +
    '<div style="display:flex;justify-content:flex-end;align-items:flex-start;margin-bottom:20px">' +
      '<div class="doc-block">' +
        '<div class="doc-ttl">INVOICE</div>' +
        '<div class="doc-no">' + esc(inv.no) + '</div>' +
        '<div class="doc-meta">Date: ' + esc(inv.date) + '</div>' +
        '<div class="doc-meta">Against: ' + esc(inv.qno) + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="meta">' +
      '<div class="mc"><div class="mc-lbl">Customer / Firm</div><div class="mc-val">' + esc(inv.customer||'—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Product / Project</div><div class="mc-val">' + esc(inv.title||'—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Invoice No.</div><div class="mc-val">' + esc(inv.no) + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Status</div><div class="mc-val">' + esc(inv.status||'unpaid') + '</div></div>' +
    '</div>' +
    tableHtml +
    (q
      ? '<div class="terms">' +
          '<b>Payment Terms:</b> ' + esc(q.terms||'As agreed') + '<br>' +
          '<b>Delivery:</b> '      + esc(q.delivery||'As agreed') + '<br>' +
          '<b>Validity:</b> '      + esc(q.validity||'') + '<br>' +
          '<b>Note:</b> '          + esc(CO.noteDefault||'Thank you for your business.') +
        '</div>'
      : '') +
    printFooter() +
    '</div>';
  _openPrintWindow('Invoice ' + (inv.no == null ? '' : inv.no), printCss(), body, '⚠ Popup blocked — allow popups and retry');
}


/* ══════════════════════════════════════════════════════
   COLUMN RESIZING
══════════════════════════════════════════════════════ */
function initResize() {
  setTimeout(()=>{
    document.querySelectorAll('.col-resize').forEach(handle=>{
      if (handle._resizeInit) return;
      handle._resizeInit = true;
      let startX, startW, th;
      handle.addEventListener('mousedown', e=>{
        th=handle.closest('th');
        startX=e.pageX; startW=th.offsetWidth;
        handle.classList.add('dragging');
        e.preventDefault();
        const onMove=ev=>{
          const newW=Math.max(50,startW+(ev.pageX-startX));
          th.style.width=newW+'px';
          th.style.minWidth=newW+'px';
        };
        const onUp=()=>{
          handle.classList.remove('dragging');
          document.removeEventListener('mousemove',onMove);
          document.removeEventListener('mouseup',onUp);
        };
        document.addEventListener('mousemove',onMove);
        document.addEventListener('mouseup',onUp);
      });
    });
  },100);
}

// initResize is called inside go() via the resizeAfterRender flag below

/* ══════════════════════════════════════════════════════
   MODAL
══════════════════════════════════════════════════════ */
let _moOk = null;
let _moTrigger = null;
function openMo(a, b, c, d) {
  // Detect 3-arg vs 4-arg call: if d is defined, first arg is id (ignored)
  var title = (d !== undefined) ? b : a;
  var body  = (d !== undefined) ? c : b;
  var ok    = (d !== undefined) ? d : c;
  // A dialog may replace the footer buttons (see _moFooter); put the default Discard / Save back first
  var _mf = document.getElementById('mo-f');
  if (_mf && (_mf.getAttribute('data-custom') || !document.getElementById('mo-ok'))) {
    _mf.innerHTML = '<button class="sm" onclick="closeMo()">Discard</button><button class="bA" id="mo-ok" onclick="moOk()">Save</button>';
    _mf.removeAttribute('data-custom');
  }
  // Original openMo body below:
  _moTrigger = document.activeElement || null;
  document.getElementById('mo-h').textContent = title;
  var _moov=document.querySelector('.mo-ov');
  if(_moov){_moov.setAttribute('aria-label', title);_moov.removeAttribute('aria-hidden');}
  // body is dialog MARKUP built by the caller (every data value in it already went through esc / Safe.*); title is text (textContent above)
  document.getElementById('mo-b').innerHTML = Safe.raw(body);
  document.getElementById('mo').classList.add('on');
  _moOk = ok || null;
  document.getElementById('mo-ok').style.display = ok ? '' : 'none';
  setTimeout(function(){
    var el=document.querySelector('#mo-b input,#mo-b select,#mo-b textarea,#mo-b button:not([style*="display:none"])');
    if(el)el.focus();
  },60);
}
function closeMo() {
  document.getElementById('mo').classList.remove('on');
  if (window._moReset) window._moReset();
  _moOk = null;
  var _moov=document.querySelector('.mo-ov');
  if(_moov) _moov.setAttribute('aria-hidden','true');
  if(_moTrigger && typeof _moTrigger.focus==='function') _moTrigger.focus();
  _moTrigger=null;
}
function _closeMo(e) { if (e.target === document.getElementById('mo')) closeMo(); }
function moOk() { if (_moOk) _moOk(); }

/* ══════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════
   COMPANY PROFILE
═══════════════════════════════════════════════════════════ */
var CO = {
  name: 'MY SOLAR',
  tagline: 'Solar Products & Solutions',
  address: 'Limbdi, Surendranagar, Gujarat - 363421',
  phone: '+91 9722883590',
  email: 'info@mysolarhome.in',
  website: 'mysolarhome.in',
  gstin: '',
  bank: '',
  ifsc: '',
  logoData: '',        // base64 data URL
  logoPos: 'left',     // left | right | center
  quotePrefx: 'Q',
  termsDefault: '70% Advance + 30% Before Dispatch',
  deliveryDefault: '7-8 Working Days',
  validityDefault: '30 Days',
  noteDefault: 'All prices in INR. GST as applicable. Subject to stock availability.',
  upi: '',
  city: '',
  marginDefault: 20,
  sidebarMode:'show',      // show | hide | auto
  // App settings
  gstRate:       18,
  dateFormat:    'DD/MM/YYYY',   // DD/MM/YYYY | MM/DD/YYYY | YYYY-MM-DD
  confirmDelete: true,
  denseTables:   false,
  toastDuration: 3000,           // ms
  csvSep:        ',',            // , or ;
  autoSaveInt:   90,             // seconds
  defaultDisc:   0,
};

/* =====================================================
   ML - Master Lists: dropdowns across the app
===================================================== */
var ML = {
  customerTypes: ['Installer','EPC Contractor','Distributor','Retailer','Trader','Government','Direct','Individual','Other'],
  industries: ['Solar Energy','Electrical Contractor','Construction','Real Estate','Manufacturing','Agriculture','Telecom','IT / Technology','Other'],
  indiaStates: ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Delhi','Jammu & Kashmir','Ladakh','Chandigarh','Puducherry','Andaman & Nicobar','Dadra & Nagar Haveli','Daman & Diu','Lakshadweep'],
  paymentTerms: ['Advance 100%','70% Advance + 30% Before Dispatch','50% Advance + 50% on Delivery','30 Days Credit','45 Days Credit','60 Days Credit','90 Days Credit','COD','LC - Letter of Credit'],
  gstTypes: ['Regular','Composition','Unregistered','SEZ Unit','SEZ Developer','Consumer'],
  priorities: ['High','Medium','Low'],
  leadSources: ['Direct Inquiry','Reference / Referral','Exhibition / Trade Show','Online / Website','Social Media','Cold Call','Distributor Network','Agent / Broker','Government Tender','Other'],
  docTypes: ['GST Certificate','PAN Card','Trade License','Shop Act License','MSME Certificate','IEC Code','Aadhar Card','Electricity Bill','Company Incorporation','Director Aadhar','Bank Statement','Cancelled Cheque','Agreement / Contract','Purchase Order','Other'],
  pricelistTypes: ['Standard','Wholesale','Retail','Distributor','Government / PSU','Special Project','Seasonal Offer'],
  ratings: ['A+','A','B+','B','C'],
  currencies: ['INR ₹','USD $','EUR €','AED د.إ'],
};

function _rAppSettings() {
  if (!_userCan('manage_users')) return '<div class="empty card p4"><div class="empty-title">Admin access required</div></div>';
  function _ssel(id, val, opts) {
    return '<select id="'+esc(id)+'" class="finp" style="width:auto" onchange="syncCOFromForm()" oninput="syncCOFromForm()">'+
      opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(val)===String(o[0])?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+
    '</select>';
  }
  // syncCOFromForm() reads every checkbox by id, so the handler is a constant (no code is passed in)
  function _stgl(id, val) {
    return '<label class="tgl"><input type="checkbox" id="'+esc(id)+'" '+(val?'checked':'')+' onchange="syncCOFromForm()"><span class="tgl-s"></span></label>';
  }
  // label and desc are plain text (escaped); ctrl is markup built right here from constants and numbers (Safe.raw)
  function _srow(label, desc, ctrl) {
    return '<div class="appl-section-row">' +
      '<div class="appl-row-l"><div class="appl-row-t">'+esc(label)+'</div><div class="appl-row-d">'+esc(desc)+'</div></div>' +
      '<div class="appl-row-r">'+Safe.raw(ctrl)+'</div>' +
    '</div>';
  }
  return '' +
    /* ── Layout ── */
    '<span class="appl-group" style="margin-top:0"> Layout</span>'+
    '<div class="appl-section">'+
      '<div class="appl-section-hdr">Sidebar</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Sidebar Mode</div>'+
          '<div class="appl-row-d">Show, hide or auto-hide the sidebar</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-sidebar-seg">'+
            [['show','Show'],['hide','Hide'],['auto','Auto']].map(function(s){
              return '<button class="appl-seg-btn'+(CO.sidebarMode===s[0]?' on':'')+'" onclick="applySidebarMode(\''+Safe.js(s[0])+'\');document.querySelectorAll(\'#ui-sidebar-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+esc(s[1])+'</button>';
            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>'+
    /* ── App Behaviour ── */
    '<span class="appl-group" style="margin-top:24px"> App Behaviour</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">Controls and workflow preferences</div>' +
      _srow('Confirm Before Delete', 'Show a confirmation dialog before deleting quotes or items',
        _stgl('co-confirm-del', CO.confirmDelete!==false)) +
      _srow('Auto-Save Interval', 'How often to auto-save your draft estimate (seconds)',
        '<input type="number" id="co-autosave" min="30" max="600" value="'+(Safe.num(CO.autoSaveInt,90)||90)+'" style="width:80px" class="finp" onchange="syncCOFromForm()" oninput="syncCOFromForm()"> s') +
    '</div>' +
    /* ── Quote Defaults ── */
    '<span class="appl-group" style="margin-top:20px"> Quote Defaults</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">Applied to every new estimate</div>' +
      _srow('GST Rate %', 'GST percentage used on quotes and invoices when "Add GST" is ticked (0 is allowed). A saved quote keeps the rate it was saved with.',
        '<input type="number" id="co-gst-rate" min="0" max="100" step="0.01" value="'+Safe.num(coGstRate(),18)+'" style="width:80px" class="finp" oninput="syncCOFromForm()"> %') +
      _srow('Default Discount %', 'Pre-fill discount percentage on all new quotes',
        '<input type="number" id="co-default-disc" min="0" max="50" value="'+Safe.num(CO.defaultDisc,0)+'" style="width:70px" class="finp" oninput="syncCOFromForm()"> %') +
    '</div>' +
    /* ── Display ── */
    '<span class="appl-group" style="margin-top:20px"> Display & Formatting</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">How data is displayed throughout the app</div>' +
      _srow('Date Format', 'Format used on quotes, invoices and exports',
        _ssel('co-date-fmt', CO.dateFormat||'DD/MM/YYYY', [
          ['DD/MM/YYYY','DD/MM/YYYY (Indian)'],
          ['MM/DD/YYYY','MM/DD/YYYY (US)'],
          ['YYYY-MM-DD','YYYY-MM-DD (ISO)']
        ])) +
      _srow('Toast Duration', 'How long notification messages stay visible (ms)',
        _ssel('co-toast-dur', CO.toastDuration||3000, [
          [2000,'2 seconds'],[3000,'3 seconds'],[5000,'5 seconds'],[8000,'8 seconds']
        ])) +
    '</div>' +
    /* ── Export ── */
    '<span class="appl-group" style="margin-top:20px"> Export Settings</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">CSV and report export preferences</div>' +
      _srow('CSV Separator', 'Character used to separate values in CSV exports',
        _ssel('co-csv-sep', CO.csvSep||',', [
          [',','Comma ( , )'],[';','Semicolon ( ; )'],['tab','Tab']
        ])) +
    '</div>' +
    rDataSettings();   // REVIEW-accepted: markup from js/storage.js (Security-A scope)
}

/* The company logo <img>. CO.logoData is stored data: only a png / jpeg / webp base64 data URL is ever put in src
   (SafeUI.logoSrc refuses svg and every other scheme), the alt text is escaped. kind picks one of our own styles. */
function _logoImg(kind) {
  var src = SafeUI.logoSrc(CO.logoData);
  if (!src) return '';
  return '<img src="'+Safe.href(src,{data:true})+'" style="'+(kind==='profile'
      ? 'max-height:80px;max-width:200px;object-fit:contain;border-radius:var(--ui-r);border:1.5px solid var(--bd2);padding:8px;background:#fff'
      : kind==='preview' ? 'max-height:50px;max-width:120px;object-fit:contain'
      : 'max-height:65px;max-width:150px;object-fit:contain')+'" alt="'+esc(CO.name||'Company Logo')+'">';
}
function rProfile() {
  if(!_userCan('edit_profile')) return '<div class="empty card p4"><div class="empty-title">Admin access required</div><div class="empty-sub">Only an administrator can change the company profile.</div></div>';
  var logoPreview = _logoImg('profile')
    || '<div style="width:200px;height:80px;border:2px dashed var(--bdr);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--t3);font-size:12px;flex-direction:column;gap:4px"><span style="font-size:24px"></span><span>No logo uploaded</span></div>';

  return '<div style="max-width:900px">'+

    /* ── PAGE HEADER ── */
    '<div class="flex ic jb mb4">'+
      '<div>'+
        '<div style="font-size:18px;font-weight:800;color:var(--t0)">Company Profile</div>'+
        '<div style="font-size:12.5px;color:var(--t2);margin-top:3px">Used on all quotations, proforma invoices and print headers</div>'+
    '<div id="co-save-status" class="tx-xs mt1 tx-m">&nbsp;</div>'+
      '<div style="margin-top:6px;display:flex;align-items:center;gap:8px">'+
        Safe.raw((function(){        // progress bar markup: only a number (pct) comes from the data
          var sc=0;
          if(CO.name)sc++;if(CO.address)sc++;if(CO.phone)sc++;
          if(CO.gstin)sc++;if(CO.bank)sc++;if(CO.logoData)sc++;
          if(CO.email)sc++;if(CO.upi)sc++;
          var pct=Math.round(sc/8*100);
          return '<div style="height:4px;width:90px;background:var(--s3);border-radius:2px;overflow:hidden">'+
            '<div style="height:100%;background:'+(pct>=80?'var(--T)':'var(--A)')+';width:'+pct+'%;border-radius:2px"></div>'+
          '</div><span style="font-size:11px;color:var(--t2)">'+pct+'% profile complete</span>';
        })())+
      '</div>'+
      '</div>'+
      '<button onclick="saveCoProfile()" class="bA" style="padding:9px 22px;border-radius:var(--r2);cursor:pointer;font-size:13px;font-weight:700;font-family:inherit;display:flex;align-items:center;gap:6px">&#x2713; Save Profile</button>'+
    '</div>'+

    '<div class="profile-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start">'+

      /* ── LEFT COLUMN ── */
      '<div class="mod-wrap">'+

        /* Company Identity */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Company Identity</span>'+
          '</div>'+
          '<div style="display:flex;flex-direction:column;gap:11px">'+
            pFld('Company Name *','co-name',CO.name,"CO.name=this.value")+
            pFld('Tagline / Slogan','co-tag',CO.tagline,"CO.tagline=this.value",'e.g. Solar Products & Solutions')+
            pFld('GSTIN','co-gst',CO.gstin,"CO.gstin=this.value",'e.g. 24AAAAA0000A1Z5')+
          '</div>'+
        '</div>'+

        /* Contact Details */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Contact Details</span>'+
          '</div>'+
          '<div style="display:flex;flex-direction:column;gap:11px">'+
            pFld('Full Address *','co-addr',CO.address,"CO.address=this.value",'Street, City, State - PIN')+
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">'+
              pFld('Phone / Mobile *','co-ph',CO.phone,"CO.phone=this.value",'+91 XXXXXXXXXX')+
              pFld('Email','co-em',CO.email,"CO.email=this.value",'info@example.com')+
            '</div>'+
            pFld('Website','co-web',CO.website,"CO.website=this.value",'www.example.com')+
          '</div>'+
        '</div>'+

        /* Bank Details */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Bank &amp; Payment</span>'+
          '</div>'+
          '<div style="display:flex;flex-direction:column;gap:11px">'+
            pFld('Bank Name &amp; Account No.','co-bank',CO.bank,"CO.bank=this.value",'e.g. HDFC Bank A/C: 12345678901234')+
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">'+
              pFld('IFSC Code','co-ifsc',CO.ifsc,"CO.ifsc=this.value",'e.g. HDFC0001234')+
              pFld('City / Location','co-city',CO.city||'','CO.city=this.value','e.g. Ahmedabad, Gujarat')+
            pFld('UPI ID','co-upi',CO.upi||'',  "CO.upi=this.value",'e.g. 9999@upi')+
            '</div>'+
          '</div>'+
        '</div>'+

        /* Quote Defaults */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Quotation Defaults</span>'+
          '</div>'+
          '<div style="display:flex;flex-direction:column;gap:11px">'+
            '<div style="display:grid;grid-template-columns:100px 1fr;gap:9px;align-items:end">'+
              pFld('Default Markup % (on cost)','co-mgnd',(CO.marginDefault==null?20:CO.marginDefault),"syncCOFromForm()",'e.g. 20')+
              pFld('Quote Prefix','co-qpfx',CO.quotePrefx,"CO.quotePrefx=this.value",'Q')+
            '</div>'+
            pFld('Payment Terms','co-terms',CO.termsDefault,"CO.termsDefault=this.value",'70% Advance + 30% Before Dispatch')+
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">'+
              pFld('Delivery Timeline','co-del',CO.deliveryDefault,"CO.deliveryDefault=this.value",'7-8 Working Days')+
              pFld('Quote Validity (days)','co-val-days',(parseInt(CO.validityDefault,10)||30),"syncCOFromForm()",'30')+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Default Note on Quotation</span>'+
              '<textarea id="co-note" rows="2" class="finp" style="resize:vertical;min-height:52px">'+esc(CO.noteDefault||'')+'</textarea>'+
            '</div>'+
          '</div>'+
        '</div>'+

      '</div>'+

      /* ── RIGHT COLUMN ── */
      '<div class="mod-wrap">'+

        /* Logo Upload */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Company Logo</span>'+
          '</div>'+

          '<div id="logo-preview" style="text-align:center;margin-bottom:14px;padding:16px;background:var(--s2);border-radius:var(--r2);min-height:110px;display:flex;align-items:center;justify-content:center">'+
            logoPreview+
          '</div>'+

          '<div style="display:flex;flex-direction:column;gap:10px">'+
            '<div>'+
              '<span class="lbl">Upload Logo (PNG, JPG, SVG)</span>'+
              '<label style="display:flex;align-items:center;gap:8px;padding:9px 12px;background:var(--s2);border:1.5px dashed var(--bdr);border-radius:var(--r2);cursor:pointer;margin-top:4px;transition:.13s;font-size:13px;color:var(--t2)" onmouseover="this.style.borderColor=\'var(--A)\';this.style.background=\'var(--Alt)\'" onmouseout="this.style.borderColor=\'var(--bdr)\';this.style.background=\'var(--s2)\'">'+
                '<span style="font-size:18px"></span>'+
                '<span>Click to choose file or drag &amp; drop</span>'+
                '<input type="file" accept="image/*" onchange="uploadLogo(this)" style="display:none">'+
              '</label>'+
            '</div>'+

            '<div>'+
              '<span class="lbl">Logo Position in Print Header</span>'+
              '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:5px">'+
                logoPos('left','Left',CO.logoPos)+
                logoPos('center','Center',CO.logoPos)+
                logoPos('right','Right',CO.logoPos)+
              '</div>'+
            '</div>'+

            (CO.logoData?
              '<button id="logo-remove-btn" onclick="CO.logoData=\'\';var p=document.getElementById(\'logo-preview\');if(p)p.innerHTML=\'<div style=\\\'width:200px;height:80px;border:2px dashed var(--bdr);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--t3);font-size:12px\\\'>No logo</div>\';toast(\'Logo removed — click Save\')" style="padding:6px 14px;font-size:12px;background:var(--Rlt);border:1.5px solid var(--Rmd);border-radius:var(--r);color:var(--R);cursor:pointer;font-family:inherit;width:fit-content"> Remove Logo</button>'
              :'')+
          '</div>'+
        '</div>'+

        /* Live Preview */
        '<div class="card p4">'+
          '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">'+
            '<span style="font-size:16px"></span>'+
            '<span style="font-size:12px;font-weight:800;color:var(--t2);text-transform:uppercase;letter-spacing:.07em">Quotation Header Preview</span>'+
          '</div>'+
          '<div id="co-hdr-preview" style="background:#fff;border-radius:6px;padding:14px 16px;border:1.5px solid var(--bdr);font-family:Segoe UI,Arial,sans-serif">'+
            coHeaderPreview()+
          '</div>'+
          '<div style="margin-top:10px;display:flex;gap:8px">'+
            '<button onclick="go(\'profile\')" style="flex:1;padding:7px;font-size:12px;font-weight:600;background:var(--Tlt);border:1.5px solid var(--T);border-radius:var(--r);color:var(--T);cursor:pointer;font-family:inherit">&#x21BA; Refresh Preview</button>'+
            '<button onclick="saveCoProfile()" style="flex:1;padding:7px;font-size:12px;font-weight:700;background:var(--A);border:1.5px solid var(--A);border-radius:var(--r);color:var(--s0);cursor:pointer;font-family:inherit">&#x2713; Save</button>'+
          '</div>'+
        '</div>'+

        /* Tips */
        '<div style="background:var(--Blt);border:1.5px solid var(--bdr);border-radius:var(--r2);padding:13px 15px;font-size:12px;color:var(--t1);line-height:1.75">'+
          '<div style="font-weight:700;margin-bottom:5px;color:var(--B)"> Tips</div>'+
          '<ul style="padding-left:16px;margin:0">'+
            '<li>Company Name and Address appear on every print header</li>'+
            '<li>Logo supports PNG, JPG, SVG — max ~2MB recommended</li>'+
            '<li>GSTIN appears below phone number in the footer</li>'+
            '<li>Bank details print on the quotation footer</li>'+
            '<li>Changes apply to all future prints immediately</li>'+
          '</ul>'+
        '</div>'+

      '</div>'+
    _rAppSettings()+
    '<div style="display:flex;justify-content:flex-end;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button onclick="saveCoProfile()" class="bA" style="padding:9px 22px;border-radius:var(--r2);cursor:pointer;font-size:13px;font-weight:700;font-family:inherit;display:flex;align-items:center;gap:6px">\u2713 Save Profile</button>'+
    '</div>'+
  '</div>';
}

/* Profile text field. label is our own constant markup (may contain &amp;); onchange is either 'syncCOFromForm()' or
   'CO.<field>=this.value': the second form is turned into data-k + coField(this), so no code string is ever copied
   into the page from the caller. */
var CO_TEXT_FIELDS = {name:1,tagline:1,gstin:1,address:1,phone:1,email:1,website:1,bank:1,ifsc:1,city:1,upi:1,quotePrefx:1,termsDefault:1,deliveryDefault:1};
function coField(el) { var k = el && el.dataset && el.dataset.k; if (CO_TEXT_FIELDS[k] === 1) CO[k] = el.value; }
function pFld(label, id, val, onchange, placeholder) {
  var m = /^CO\.([A-Za-z]+)=this\.value$/.exec(String(onchange));
  return '<div><span class="lbl">'+Safe.raw(label)+'</span>' +
    '<input id="'+esc(id)+'" class="finp" value="'+esc(val||'')+'" placeholder="'+esc(placeholder||'')+'" data-k="'+esc(m?m[1]:'')+'" oninput="'+(m?'coField(this)':'syncCOFromForm()')+'" ' +
    'style="margin-top:3px" ' +
    '>'+
    '</div>';
}

function logoPos(val, label, current) {
  var on = (current === val);
  return '<label style="display:flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;padding:7px 10px;background:'+(on?'var(--Alt)':'var(--s1)')+';border:1.5px solid '+(on?'var(--A)':'var(--bdr)')+';border-radius:var(--r);font-size:12.5px;font-weight:'+(on?'700':'500')+';transition:.12s" onclick="CO.logoPos=\''+Safe.js(val)+'\';go(\'profile\')">'+
    '<input type="radio" name="co-lp" value="'+esc(val)+'"'+(on?' checked':'')+' style="accent-color:var(--A)"> '+esc(label)+'</label>';
}

function syncCOFromForm() {
  var m={'co-name':'name','co-tag':'tagline','co-gst':'gstin','co-addr':'address',
         'co-ph':'phone','co-em':'email','co-web':'website','co-bank':'bank',
         'co-ifsc':'ifsc','co-upi':'upi','co-city':'city',
         'co-qpfx':'quotePrefx',
         'co-terms':'termsDefault','co-del':'deliveryDefault',
         'co-note':'noteDefault'};
  // numeric fields: an empty or invalid entry never changes the saved value (and never turns into a default)
  var num={'co-mgnd':['marginDefault',0,99],'co-gst-rate':['gstRate',0,100],'co-default-disc':['defaultDisc',0,100],'co-autosave':['autoSaveInt',30,600],'co-val-days':['_validityDays',1,3650]};
  var intervalChanged=false;
  Object.keys(num).forEach(function(id){
    var el=document.getElementById(id); if(!el) return;
    var v=SU.parsePrice(el.value);
    if(v===null||isNaN(v)){ el.style.borderColor='var(--err,#d9534f)'; return; }
    el.style.borderColor='';
    var spec=num[id], c=Math.max(spec[1],Math.min(spec[2],v));
    if(spec[0]==='_validityDays'){ CO.validityDefault=Math.round(c)+' Days'; }
    else { if(spec[0]==='autoSaveInt' && CO.autoSaveInt!==c) intervalChanged=true; CO[spec[0]]=c; }
  });
  var dt=document.getElementById('co-date-fmt'); if(dt) CO.dateFormat=dt.value;
  var cs=document.getElementById('co-csv-sep'); if(cs) CO.csvSep=cs.value;
  var td=document.getElementById('co-toast-dur'); if(td&&isFinite(+td.value)) CO.toastDuration=+td.value;
  var _chkMap={'co-confirm-del':'confirmDelete'};
  Object.keys(_chkMap).forEach(function(id){
    var el=document.getElementById(id); if(el) CO[_chkMap[id]]=el.checked;
  });
  Object.keys(m).forEach(function(id){var el=document.getElementById(id);if(el)CO[m[id]]=el.value;});
  if(intervalChanged) applyAutoSaveInterval();
  if(PAGE==='settings'){ clearTimeout(window._setSaveT); window._setSaveT=setTimeout(persistCO,400); }   // the Settings page has no Save button: settings are saved as you change them
}

function saveCoProfile(){
  if(!_userCan('edit_profile')){toast('Only an admin can change the company profile.','warning');return;}
  if(PAGE!=='profile'){toast('Go to Company Profile to save.','warning');return;}
  syncCOFromForm();
  if(!String(CO.name||'').trim()){toast('Company name is required.','warning');return;}
  var wantLogo=CO.logoData||'', oldLogo='';
  try{oldLogo=localStorage.getItem(_ckey('co_logo'))||'';}catch(e){}
  var logoOk=true;
  if(wantLogo!==oldLogo){
    logoOk=_saveLogoIfChanged();
    if(!logoOk){
      CO.logoData=oldLogo;
      var prev=document.getElementById('logo-preview');
      if(prev) prev.innerHTML=SafeUI.logoSrc(oldLogo)?'<img src="'+Safe.href(SafeUI.logoSrc(oldLogo),{data:true})+'" style="max-height:80px;max-width:200px;object-fit:contain" alt="Company logo">':'<span class="tx-m">No logo</span>';
    }
  }
  if(!lsWrite(_ckey('co'),JSON.stringify(_coRecord()),'the company profile')) return;
  // keep the company list (header, switcher) in step with the profile
  var rec=COMPANIES.find(function(c){return c.id===CURRENT_COMPANY_ID;});
  if(rec){ ['name','tagline','address','phone','email','gstin','website','quotePrefx'].forEach(function(k){rec[k]=CO[k]||'';}); _saveCompanies(); _updateHeaderUser(); }   // COMPANIES is the source of truth for these (loadCoFromCompany)
  if(logoOk) toast('Company Profile saved',3000,'success');
  else toast('Profile saved, but the logo could NOT be saved (browser storage is full). The previous logo was kept.',9000,'error');
  var hprev=document.getElementById('co-hdr-preview');
  if(hprev) hprev.innerHTML=coHeaderPreview();
  refreshProfileStatus();
}

function refreshProfileStatus() {
  var el = document.getElementById('co-save-status');
  if (el) {
    var saved = false; try { saved = !!localStorage.getItem(_ckey('co')); } catch(e) {}
    el.textContent = saved ? '✓ Profile saved to browser' : ' Not yet saved — click Save Profile';
    el.style.color = saved ? 'var(--T)' : 'var(--A)';
  }
}

function coHeaderPreview() {
  var logoHtml = _logoImg('preview');
  var pos = CO.logoPos;
  var nameBlock = '<div style="font-size:16px;font-weight:800;color:var(--A)">'+esc(CO.name)+'</div>' +
    '<div style="font-size:10px;color:var(--t2);margin-top:2px">'+esc(CO.tagline)+'</div>' +
    '<div style="font-size:10px;color:var(--t2)">'+esc(CO.phone)+' &nbsp;&middot;&nbsp; '+esc(CO.website)+'</div>';
  if (pos === 'right') {
    return '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--A);padding-bottom:10px">'+nameBlock+logoHtml+'</div>';
  } else if (pos === 'center') {
    return '<div style="text-align:center;border-bottom:2px solid var(--A);padding-bottom:10px">'+
      (logoHtml?'<div style="margin-bottom:6px">'+logoHtml+'</div>':'')+nameBlock+'</div>';
  } else {
    return '<div style="display:flex;align-items:center;gap:14px;border-bottom:2px solid var(--A);padding-bottom:10px">'+
      (logoHtml?'<div style="flex-shrink:0">'+logoHtml+'</div>':'')+nameBlock+'</div>';
  }
}

function uploadLogo(input) {
  if(!_userCan('edit_profile')){toast('Only an admin can change the company profile.','warning');return;}
  var file = input.files[0];
  if (!file) return;
  if (!/^image\//i.test(file.type || '')) { toast('Please choose an image file (PNG, JPG or WEBP).', 'warning'); return; }
  if (file.size > 3 * 1024 * 1024) {
    toast(' Logo too large — use an image under 3MB');
    return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    var raw = e.target.result;
    var img = new Image();
    img.onload = function() {
      var canvas = document.createElement('canvas');
      var mH = 200, mW = 400;
      var ratio = Math.min(mW / img.width, mH / img.height, 1);
      canvas.width  = Math.round(img.width  * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      CO.logoData = canvas.toDataURL('image/png', 0.85);
      applyLogoPreview();
    };
    // the picture could not be decoded: keep the original only when it is a plain png / jpeg / webp data URL
    img.onerror = function() {
      if (!SafeUI.logoSrc(raw)) { toast('That file is not a usable logo image (use PNG, JPG or WEBP).', 'warning'); return; }
      CO.logoData = raw; applyLogoPreview();
    };
    // REVIEW-accepted: raw is the data URL of the file the user just picked; it is only decoded by an off-screen Image
    // (to be redrawn as PNG on a canvas), never inserted into the page, and only an image/* data URL is accepted.
    if (!/^data:image\//i.test(String(raw))) { toast('That file is not an image.', 'warning'); return; }
    img.src = raw;
    function applyLogoPreview() {
      var prev = document.getElementById('logo-preview');
      if (prev) prev.innerHTML = _logoImg('profile');
      var hp = document.getElementById('co-hdr-preview');
      if (hp) hp.innerHTML = coHeaderPreview();
      var rmv = document.getElementById('logo-remove-btn');
      if (rmv) rmv.style.display = 'block';
      toast('✓ Logo ready — click Save Profile to keep it');
    }
  };
  reader.readAsDataURL(file);
}

/* ═══════════════════════════════════════════════════════════
   MULTI-BOM STATE & HELPERS
═══════════════════════════════════════════════════════════ */
function newBomEntry(name) {
  return { id: uid(), name: name||'BOM', tmplId:null, items:[], margin:null, qty:1, specs:'' };
}
function activeBOM() {
  if(!BLD||!BLD.boms||!BLD.boms.length) return {items:[],margin:null,name:'BOM',id:'_empty',qty:1};
  var b=BLD.boms[BLD.activeBom]||BLD.boms[0];
  if(!b.qty||isNaN(+b.qty)||+b.qty<1)b.qty=1; else b.qty=Math.round(+b.qty);
  if(!b.items)b.items=[];
  return b;
}
/* Totals options for a quote: the one being edited (BLD) or a saved quote object.
   gstRate is the rate FROZEN on the quote; only a quote that never had one uses the company setting. */
function totalsOpts(src) {
  src = src || BLD || {};
  var gr = (src.gstRate === undefined || src.gstRate === null || src.gstRate === '' || isNaN(+src.gstRate)) ? coGstRate() : +src.gstRate;
  return {
    defaultMarkup: numOr(src.margin, coMarkupDefault()),
    freight: src.freight, other: src.other,
    discount: src.discount, discountType: src.discType === 'amount' ? 'amount' : 'percent',
    gst: !!src.gst, gstRate: gr
  };
}
/* Quote/BLD boms -> input of computeTotals (rates resolved with effRate = frozen rate / override). */
function bomsForTotals(boms) {
  return (boms || []).map(function (b) {
    return {
      name: b.name, qty: b.qty, markup: numOr(b.margin, undefined),
      items: (b.items || []).map(function (it) {
        return { qty: it.qty, rate: effRate(it), markup: numOr(it.mr, undefined) };
      })
    };
  });
}
function calcQuoteTotals(src) {
  src = src || BLD || {};
  return computeTotals(bomsForTotals(src.boms), totalsOpts(src));
}
function calcAllBoms() {
  var T = calcQuoteTotals(BLD);
  var boms = (BLD && BLD.boms) || [];
  var bomSummaries = boms.map(function (bom, i) {
    var L = T.lines[i];
    var rows = (bom.items || []).map(function (it, j) {
      var li = L.items[j];
      return Object.assign({}, it, { rate: li.unitCost, tot: li.cost, itemMgn: li.markup, unitSell: li.unitSell, sell: li.amount });
    });
    return { bom: bom, rows: rows, cost: L.cost, unitCost: L.unitCost, unitSell: L.unitSell, sell: L.amount,
             bomQty: L.qty, miss: rows.filter(function (r) { return r.rate === 0; }).length };
  });
  return { bomSummaries: bomSummaries, totals: T, totalCost: T.cost, totalSell: T.subtotal, fr: T.freight, oth: T.other,
           gstAmt: T.gst, discAmt: T.discount, disc: T.discountPct, final: T.payable };
}

/* ═══════════════════════════════════════════════════════════
   MULTI-BOM MANAGEMENT
═══════════════════════════════════════════════════════════ */
function addBOM() {
  bldSnap('Add BOM');
  var n=1;
  while(BLD.boms.some(function(b){return b.name==='BOM '+n;})) n++;
  BLD.boms.push(newBomEntry('BOM '+n));
  BLD.activeBom = BLD.boms.length-1;
  go('build'); toast('\u2713 BOM '+n+' added');
}
function removeBOM(idx) {
  if(BLD.boms.length<=1){toast('\u26a0 Need at least 1 BOM');return;}
  if(!confirm('Remove "'+BLD.boms[idx].name+'"?'))return;
  bldSnap('Remove BOM');
  BLD.boms.splice(idx,1);
  if(BLD.activeBom>=BLD.boms.length) BLD.activeBom=BLD.boms.length-1;
  go('build');
}
function switchBOM(idx){BLD.activeBom=idx;go('build');}
function renameBOM(idx,name){
  if(!BLD.boms[idx]) return;
  BLD.boms[idx].name=name;
  // Update the BOM tab label immediately without full re-render
  var tabEl=document.querySelector('.bom-tab[data-bom-idx="'+idx+'"] .bom-tab-name');
  if(tabEl) tabEl.textContent=name;
}
/* show the value that is really used in the box being edited (it keeps focus until the change event is done) */
function _showClamped(v) {
  var el = (typeof document !== 'undefined') ? document.activeElement : null;
  if (el && el.tagName === 'INPUT' && +el.value !== v) el.value = v;
}
function setBomMargin(idx,val){
  bldSnapDebounced('Set BOM markup');
  if(BLD.boms[idx]){
    var blank=(val===''||val===null||val===undefined||isNaN(+val));
    var n=blank?null:Math.max(0,Math.min(100,+val));
    BLD.boms[idx].margin=n;
    if(!blank&&n!==+val){ _showClamped(n); toast('Markup is limited to 0-100%','warning'); }
  }
  updSum();refreshPerBomPrices();autoSaveSchedule();
}
/* fromInput = true while the user is typing in the qty box: never rewrite what they typed. */
function setBomQty(idx, val, fromInput) {
  if (!BLD.boms[idx]) return;
  if (fromInput && (val === '' || isNaN(+val) || +val < 1)) return;   /* wait until a valid number is typed */
  var newQty = Math.min(QTY_MAX, Math.max(1, Math.round(+val) || 1));
  if (!fromInput && +val !== newQty) { _showClamped(newQty); if (+val > QTY_MAX) toast('Maximum quantity is 1,000,000', 'warning'); }
  bldSnapDebounced('Set BOM qty');
  BLD.boms[idx].qty = newQty;
  // Sync the DOM input value so +/- buttons show correct number (not while typing)
  var qEl = document.getElementById('s3-bom-qty-' + idx);
  if (!fromInput && qEl && +qEl.value !== newQty) qEl.value = newQty;
  // Sync Step 2 qty inputs if currently on build page
  if (idx === BLD.activeBom && typeof PAGE !== 'undefined' && PAGE === 'build') {
    var s2Inputs = document.querySelectorAll('[id^="bom-qty-"]');
    if (s2Inputs.length > idx && +s2Inputs[idx].value !== newQty) s2Inputs[idx].value = newQty;
  }
  updSum();
  refreshPerBomPrices();
}

function addEmptyBOM(){
  bldSnap('Add empty BOM');
  if(!BLD.boms)BLD.boms=[];
  var _en=1;
  while(BLD.boms.some(function(b){return b.name==='BOM '+_en;}))_en++;
  BLD.boms.push(newBomEntry('BOM '+_en));
  BLD.activeBom=BLD.boms.length-1;
  go('build');
}
/* cost of ONE box of a BOM (cost price x qty per line, each line rounded) */
function bomCostOf(b){
  return round2((b.items||[]).reduce(function(s,it){return s+round2(effRate(it)*(+it.qty||0));},0));
}
/* Item quantity: decimals (2 dp) for measured units, whole numbers otherwise. product.unit when present,
   else decimals are allowed. */
function qtyIsDecimal(pid){
  var p=gPr(pid);
  if(!p||p.unit===undefined||p.unit===null||String(p.unit).trim()==='') return true;
  return /^(m|mtr|mtrs|meter|meters|metre|metres|kg|kgs|l|lt|ltr|ltrs|litre|liter|sqm|sq\.?\s?m|ft|feet|rmt)$/i.test(String(p.unit).trim());
}
function qtyStep(pid){ return qtyIsDecimal(pid)?'0.01':'1'; }
function normQty(pid,v){
  var n=+v; if(!isFinite(n)||n<0) n=0;
  if(qtyIsDecimal(pid)) return Math.max(0.01,round2(n));
  return Math.max(1,Math.round(n));
}
/* Items that resolve to a cost rate of 0 (a quote with these would print Rs 0) */
function zeroRateItems(boms){
  var out=[];
  (boms||[]).forEach(function(b){
    (b.items||[]).forEach(function(it){
      if(effRate(it)===0){
        var p=gPr(it.pid),br=gB(it.bid);
        out.push((b.name||'BOM')+': '+(p?p.n:it.pid)+(br?' ('+br.n+')':''));
      }
    });
  });
  return out;
}
/* BOM template item -> editor item. The template's own rate becomes the override (cr); rate = today's matrix price. */
function itemFromTmpl(i){
  var ov=(i.rate!==null&&i.rate!==undefined&&i.rate!==''&&!isNaN(+i.rate)&&+i.rate>0)?+i.rate:null;
  return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:ov,rate:gP(i.bid,i.pid),mr:numOr(i.mr,null),note:i.note||''};
}
/* quote item -> template item: keeps the hand-typed rate (as `rate`), the item markup (`mr`) and the note */
function tmplItemFromQuoteItem(it){
  var o={pid:it.pid,bid:it.bid,qty:it.qty};
  if(it.cr!==null&&it.cr!==undefined&&it.cr!==''&&!isNaN(+it.cr)&&+it.cr>0)o.rate=+it.cr;
  if(it.mr!==null&&it.mr!==undefined&&it.mr!==''&&!isNaN(+it.mr))o.mr=+it.mr;
  if(it.note)o.note=it.note;
  return o;
}
/* Explicit "Refresh prices": re-read the price matrix into every row. Hand-typed rates (cr) are kept. */
function refreshPrices(){
  if(!BLD||!BLD.boms||!BLD.boms.length) return;
  if(!confirm('Re-read all rates from the current Price Matrix?\n\nThis changes the quote total. Rates you typed by hand are kept.')) return;
  bldSnap('Refresh prices');
  var n=0;
  BLD.boms.forEach(function(b){(b.items||[]).forEach(function(it){var np=gP(it.bid,it.pid);if(it.rate!==np){it.rate=np;n++;}});});
  go('build');
  toast(n?'\u2713 '+n+' rate'+(n!==1?'s':'')+' updated from the Price Matrix':'Prices already match the Price Matrix');
}
function bomTabsHtml(){
  return BLD.boms.map(function(b,i){
    var cost=bomCostOf(b);
    var isAct=i===BLD.activeBom;
    return '<div style="display:flex;align-items:center">'+
      '<div onclick="switchBOM('+i+')" style="padding:8px 14px 7px;cursor:pointer;font-size:12.5px;font-weight:'+(isAct?'700':'500')+';color:'+(isAct?'var(--A)':'var(--t2)')+';border-bottom:'+(isAct?'2.5px solid var(--A)':'2.5px solid transparent')+';white-space:nowrap;display:flex;align-items:center;gap:5px">'+
        esc(b.name)+(_userCan('view_cost')?'<span style="font-size:10.5px;opacity:.6;font-family:monospace">\u20b9'+fmt(cost)+'</span>':'')+
      '</div>'+
      (BLD.boms.length>1?'<button onclick="removeBOM('+i+')" style="border:none;background:none;cursor:pointer;color:var(--R);font-size:12px;padding:3px 4px;opacity:.5" onmouseover="this.style.opacity=1" onmouseout="this.style.opacity=.5">\u00d7</button>':'')+
    '</div>';
  }).join('')+
  '<button onclick="addBOM()" style="border:none;background:none;cursor:pointer;color:var(--A);font-size:13px;padding:8px 12px;font-weight:700;white-space:nowrap">+ Add BOM</button>';
}

/* ═══════════════════════════════════════════════════════════
   STEP 1: TEMPLATE SELECTION (MULTI-SELECT)
═══════════════════════════════════════════════════════════ */
/* ─── BOM COST BREAKDOWN ─────────────────────────────────── */
function bomCostBreakdown(bomOrTmpl, marginPct) {
  // Works for both DB.boms template and BLD.boms[i] entry. INTERNAL view: shows cost and markup.
  // Numbers come from computeTotals (one box), the same function as every other screen.
  if (!_userCan('view_cost')) return '<div style="text-align:center;padding:20px;color:var(--t3)">Cost details are visible to admin and manager only.</div>';
  var items = bomOrTmpl.items || [];
  var mk = (marginPct !== undefined && marginPct !== null) ? marginPct : BLD.margin;
  if (items.length === 0) return '<div style="text-align:center;padding:20px;color:var(--t3)">No components</div>';
  var isTmpl = !!bomOrTmpl.cat && !bomOrTmpl.name;   // template items carry an optional `rate` override only
  var T = computeTotals([{ qty: 1, items: items.map(function (it) {
    return { qty: it.qty, rate: isTmpl ? tmplRate(it) : effRate(it), markup: numOr(it.mr, undefined) };
  }) }], { defaultMarkup: numOr(mk, coMarkupDefault()) });
  var L = T.lines[0];

  var rows = items.map(function(it, i) {
    var p = gPr(it.pid), b = gB(it.bid), li = L.items[i];
    return '<tr style="border-bottom:1px solid var(--bdr)">' +
      '<td style="padding:7px 10px;color:var(--t3);font-size:11px;text-align:center">'+(i+1)+'</td>'+
      '<td style="padding:7px 10px">' +
        '<div style="font-weight:600;font-size:12.5px;color:var(--t0)">'+(p?esc(p.n):esc(it.pid))+'</div>'+
        (p&&p.spec?'<div style="font-size:10px;color:var(--t3);margin-top:1px">'+esc(p.spec)+'</div>':'')+
      '</td>'+
      '<td style="padding:7px 10px;font-size:12px;color:var(--t2)">'+(b?esc(b.n):esc(it.bid))+'</td>'+
      '<td style="padding:7px 10px;text-align:center;font-weight:600">'+esc(String(it.qty))+'</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;color:var(--t2)">₹'+fmtm(li.unitCost)+'</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;font-weight:600;color:var(--t0)">₹'+fmtm(li.cost)+'</td>'+
      '<td style="padding:7px 10px;text-align:center;font-size:12px;color:var(--A)">'+Safe.num(li.markup,0)+'%</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;font-weight:700;color:var(--T)">₹'+fmtm(li.amount)+'</td>'+
    '</tr>';
  }).join('');

  var totalCost = L.unitCost, totalSell = L.unitSell;
  var mkPct = totalCost > 0 ? Math.round((totalSell - totalCost) / totalCost * 1000) / 10 : 0;

  return '<div style="overflow-x:auto">'+
    '<table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
      '<thead><tr style="background:var(--s2);border-bottom:2px solid var(--bdr)">'+
        '<th style="padding:7px 10px;text-align:center;width:28px;font-size:10px;font-weight:700;color:var(--t2)">#</th>'+
        '<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--t2)">Component</th>'+
        '<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--t2);width:90px">Brand</th>'+
        '<th style="padding:7px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--t2);width:40px">Qty</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--t2);width:80px">Cost rate ₹</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--t2);width:90px">Cost ₹</th>'+
        '<th style="padding:7px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--A);width:55px">Markup%</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--T);width:90px">Sell ₹</th>'+
      '</tr></thead>'+
      '<tbody>'+rows+'</tbody>'+
      '<tfoot>'+
        '<tr style="background:var(--s2);border-top:2px solid var(--bdr)">'+
          '<td colspan="4" style="padding:8px 10px;font-weight:800;color:var(--t0)">TOTAL (1 box)</td>'+
          '<td style="padding:8px 10px;text-align:right;font-size:10px;color:var(--t3)">'+items.length+' items</td>'+
          '<td style="padding:8px 10px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:var(--t0)">₹'+fmtm(totalCost)+'</td>'+
          '<td style="padding:8px 10px;text-align:center;font-size:12px;font-weight:700;color:var(--A)">'+mkPct+'%</td>'+
          '<td style="padding:8px 10px;text-align:right;font-family:monospace;font-size:14px;font-weight:800;color:var(--T)">₹'+fmtm(totalSell)+'</td>'+
        '</tr>'+
      '</tfoot>'+
    '</table>'+
  '</div>';
}

function showBomBreakdown(tmplId) {
  var t = gBom(tmplId); if (!t) return;
  if (!_userCan('view_cost')) { toast('⚠ Cost details are visible to admin and manager only'); return; }
  openMo(
    '📊 Cost Breakdown — '+t.n,   // dialog title is set with textContent: no esc() here
    '<div style="font-size:12px;color:var(--t2);margin-bottom:10px">'+esc(t.specs)+'</div>'+
    bomCostBreakdown(t, BLD.margin),
    null
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='780px';},30);
}

function showBomBreakdownForQuote(bomIdx) {
  var bom = BLD.boms[bomIdx]; if (!bom) return;
  if (!_userCan('view_cost')) { toast('⚠ Cost details are visible to admin and manager only'); return; }
  var mgn = (bom.margin!==null&&bom.margin!==undefined) ? bom.margin : BLD.margin;
  openMo(
    '📊 Cost Breakdown — '+bom.name,   // dialog title is set with textContent: no esc() here
    bomCostBreakdown(bom, mgn),
    null
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='780px';},30);
}

/* ── Wizard customer picker ──────────────────────────────────────────
   BLD.customerId (string id) is set when the typed name is exactly one existing customer, and cleared as soon as the name
   no longer matches that customer. saveQuote (js/app.js, Masters) persists it with the quote. */
function _custKey(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function _custActive() { return (typeof DB !== 'undefined' && Array.isArray(DB.customers) ? DB.customers : []).filter(function(c){ return c && !c.archived && c.name; }); }
function _custMatches(name) { var k = _custKey(name); return k ? _custActive().filter(function(c){ return _custKey(c.name) === k; }) : []; }
function _custLinkText() {
  if (BLD.customerId != null && BLD.customerId !== '') return 'Linked to the customer record.';
  if (_custKey(BLD.customer)) return _custMatches(BLD.customer).length > 1 ? 'Several customers have this name: choose one with "+ Quote" on the Customers page.' : 'Not linked to a customer record (name only).';
  return '';
}
function _custSyncLink() {
  var cur = BLD.customerId, linked = (cur != null && cur !== '');
  if (linked) {
    var c0 = (DB.customers || []).find(function(c){ return String(c.id) === String(cur); });
    if (!c0 || _custKey(c0.name) !== _custKey(BLD.customer)) { BLD.customerId = ''; linked = false; }   // the typed name no longer matches
  }
  if (!linked) {
    var m = _custMatches(BLD.customer);
    if (m.length === 1) {
      BLD.customerId = String(m[0].id);
      if (!String(BLD.project || '').trim() && m[0].firm) BLD.project = m[0].firm;
      if (!String(BLD.site || '').trim() && m[0].city) BLD.site = m[0].city;
    }
  }
  var el = document.getElementById('s1-cust-link'); if (el) el.textContent = _custLinkText();
}
function custTyped(el) { BLD.customer = el.value; _custSyncLink(); autoSaveSchedule(); }
function custPickerHTML() {
  var opts = _custActive().slice(0, 500).map(function(c){
    var lbl = [c.firm, c.city].filter(Boolean).join(' - ');
    return '<option value="' + esc(c.name) + '"' + (lbl ? ' label="' + esc(lbl) + '"' : '') + '></option>';
  }).join('');
  return '<div class="card p4 mb3">'
    + '<label class="lbl mb2" for="s1-cust">Customer</label>'
    + '<div class="flex ic g2">'
      + '<input id="s1-cust" class="finp" list="s1-cust-dl" autocomplete="off" maxlength="120" placeholder="Type a name or choose an existing customer" value="' + esc(BLD.customer) + '" oninput="custTyped(this)" style="flex:1">'
      + '<datalist id="s1-cust-dl">' + opts + '</datalist>'
      + '<button type="button" class="sm" onclick="custNewFromWizard()">+ New customer</button>'
    + '</div>'
    + '<div class="tx-xs tx-m mt2" id="s1-cust-link">' + esc(_custLinkText()) + '</div>'
    + '</div>';
}
/* "+ New customer": the normal add-customer dialog. When it saves, the customer comes back into this estimate instead of the Customers page. */
var _custWizTok = null;
function custNewFromWizard() {
  if (typeof openAddCustomer !== 'function') return;
  var before = {}; (DB.customers || []).forEach(function(c){ before[String(c.id)] = 1; });
  var tok = {}, origGo = window.go;
  _custWizTok = tok;
  window.go = function (pg) {
    if (_custWizTok !== tok) { window.go = origGo; return origGo.apply(this, arguments); }
    _custWizTok = null; window.go = origGo;                                           // any navigation ends the hook
    var nc = (pg === 'customers') ? (DB.customers || []).find(function(c){ return !before[String(c.id)]; }) : null;
    if (!nc) return origGo.apply(this, arguments);
    BLD.customer = nc.name; BLD.customerId = String(nc.id);
    if (!String(BLD.project || '').trim() && nc.firm) BLD.project = nc.firm;
    if (!String(BLD.site || '').trim() && nc.city) BLD.site = nc.city;
    return origGo('build');
  };
  openAddCustomer();
}

function rStep1(){
  var _tQ=(typeof tmplSearch!=='undefined'&&tmplSearch)?tmplSearch.toLowerCase():'';
  var _btag2=(typeof _bomTagFilter!=='undefined'&&_bomTagFilter)?_bomTagFilter.toLowerCase():'';
  var _boms=DB.boms.filter(function(t){
    if(_tQ&&(t.n+' '+t.cat+' '+(t.specs||'')).toLowerCase().indexOf(_tQ)<0)return false;
    if(_btag2&&!(t.tags&&t.tags.some(function(tg){return tg.indexOf(_btag2)>=0;})))return false;
    return true;
  });
  var cats=[]; _boms.forEach(function(b){if(cats.indexOf(b.cat)<0)cats.push(b.cat);});
  var addedIds=BLD.boms.filter(function(b){return b.tmplId;}).map(function(b){return b.tmplId;});

  var tmplSBar='<div class="flex ic g2 mb3">'+
    '<input placeholder=" Search templates…" class="finp" value="'+esc(_tQ)+'" '+
    'id="tmpl-search" autocomplete="off" oninput="tmplSearch=this.value;_osbDefer(this,function(){go(\'build\')})" '+
    'onkeydown="if(event.key===\'Escape\'){tmplSearch=\'\';this.value=\'\';go(\'build\')}" '+
    'style="flex:1;padding:7px 11px;border:1px solid var(--bdr);border-radius:var(--r2);background:var(--s0);font-family:inherit;font-size:13px;color:var(--t0)">'+
    '<span class="tx-xs tx-m">'+_boms.length+' template'+(_boms.length!==1?'s':'')+'</span></div>';

  var noMatch=_tQ&&!_boms.length;
  var cardsHtml=noMatch?
    '<div class="card p4"><div class="fw6">No templates match “'+esc(_tQ)+'”</div>'+
    '<button class="sm bG mt3" onclick="tmplSearch=\'\';go(\'build\')">Clear</button></div>':
    cats.map(function(cat){
    var cb=_boms.filter(function(b){return b.cat===cat;});
    return '<div class="mb3">'+
      '<div class="flex ic g2 mb2">'+catTag(cat)+'<span class="tx-xs tx-m">'+cb.length+' templates</span></div>'+
      '<div class="tc-grid">'+
      cb.map(function(t){
        var cost=tmplCost(t);
        var _mp=t.items.filter(function(i){return !tmplRate(i);}).length;
        var already=addedIds.indexOf(t.id)>=0;
        var bg=already?'var(--Tlt)':'var(--s1)';
        var bdr=already?'var(--T)':'var(--bdr)';
        var col=already?'var(--T)':'var(--Adk)';
        return '<div class="tc'+(already?' tc-added':'')+'">'+
          '<div class="tc-cat">'+esc(t.cat)+(_mp?' <span class="badge badge-err" style="font-size:9px;padding:1px 4px">'+_mp+' unpriced</span>':'')+'</div>'+
          '<div class="tc-name">'+esc(t.n)+'</div>'+
          '<div class="tc-spec">'+esc(t.specs)+'</div>'+
          (_userCan('view_cost')?'<div class="tc-cost">\u20b9'+fmt(cost)+' landing</div>':'')+
          '<div class="tc-actions">'+
            '<button class="tc-btn-add'+(already?' tc-btn-added':'')+' sm" onclick="s1AddBom(this.dataset.id)" data-id="'+esc(t.id)+'">'+(already?'Added':'+ Add to Quote')+'</button>'+
            '<button class="tc-btn-prev sm" onclick="s1Preview(this.dataset.id)" data-id="'+esc(t.id)+'">Preview</button>'+
            (_userCan('view_cost')?'<button class="tc-btn-cost sm" onclick="showBomBreakdown(this.dataset.id)" data-id="'+esc(t.id)+'">Cost</button>':'')+
          '</div>'+
        '</div>';
      }).join('')+
      '</div></div>';
  }).join('');

  var addedListHtml='<div class="card p4 mb3">'+
    '<div class="flex ic jb mb2">'+
      '<div class="lbl" style="margin:0;font-size:11px">ADDED TO QUOTE</div>'+
      '<div style="background:var(--A);color:var(--s0);border-radius:10px;font-size:11px;font-weight:700;padding:2px 8px;min-width:22px;text-align:center">'+BLD.boms.length+'</div>'+
    '</div>'+
    '<div style="display:flex;flex-direction:column;gap:5px">'+
    BLD.boms.map(function(b,i){
      return '<div style="display:flex;align-items:center;gap:7px;padding:6px 9px;background:var(--s2);border-radius:var(--r);border:1.5px solid var(--bdr)">'+
        '<span style="width:20px;height:20px;border-radius:50%;background:var(--A);color:var(--s0);font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">'+(i+1)+'</span>'+
        '<input value="'+esc(b.name)+'" title="'+esc(b.name)+'" style="flex:1;border:none;background:transparent;font-weight:600;font-family:var(--ft);color:var(--t0);font-size:12px;color:var(--t0);outline:none;min-width:0;width:0;text-overflow:ellipsis;overflow:hidden" oninput="BLD.boms['+i+'].name=this.value;this.title=this.value">'+
        '<span style="font-size:11px;color:var(--t2);white-space:nowrap">'+(b.items||[]).length+' items</span>'+
        '<span style="font-size:11px;color:var(--t3)">×</span>'+
        '<input type="number" value="'+(Safe.num(b.qty,1)||1)+'" min="1" style="width:34px;text-align:center;font-size:12px;padding:3px 4px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);background:var(--sf);color:var(--t0);font-family:var(--ft);border:1.5px solid var(--bdr);border-radius:var(--r)" title="Qty of boxes" onchange="setBomQty('+i+',+this.value)">'+
        (_userCan('view_cost')?'<input type="number" value="'+Safe.num(b.margin,'')+'" min="0" max="100" style="width:48px;text-align:right;font-size:11.5px;padding:2px 5px;border:1.5px solid var(--bdr);border-radius:var(--r);background:var(--sf);color:var(--t0);font-family:var(--ft)" placeholder="'+Safe.num(BLD.margin,'')+'" title="Markup %" onchange="setBomMargin('+i+',this.value)">'+
        '<span style="font-size:10px;color:var(--t3)">%</span>':'')+
        (BLD.boms.length>1?'<button onclick="removeBOM('+i+')" style="border:none;background:none;cursor:pointer;color:var(--R);font-size:13px;padding:0 3px">\u00d7</button>':'')+
      '</div>';
    }).join('')+
    '</div>'+
    '<div style="display:flex;gap:8px;margin-top:10px">'+
      '<button onclick="BLD.step=2;go(\'build\')" class="bA" style="flex:1">'+(BLD.boms.length>0?'Configure BOMs ':'+ Add Custom BOM ')+'</button>'+
      '<button onclick="addEmptyBOM()" class="bG sm">+ Empty</button>'+
    '</div>'+
  '</div>';

  return '<div style="display:grid;grid-template-columns:1fr 300px;gap:16px;align-items:start">'+
    '<div>'+
      custPickerHTML()+
      '<div class="sh mb3"><h3>Select Templates</h3><span class="tx-xs tx-m">Add one or more templates to this quote</span></div>'+
      tmplSBar+
      cardsHtml+
      '<div class="dv"></div>'+
      '<button onclick="addEmptyBOM();BLD.step=2;go(\'build\')" class="sm bG">Start with Empty BOM</button>'+
    '</div>'+
    '<div style="position:sticky;top:0">'+addedListHtml+
      '<div style="font-size:12px;color:var(--t2);line-height:1.6;padding:10px;background:var(--s2);border-radius:var(--r2)">'+
        '<b>Tip:</b> Add multiple box types'+(_userCan('view_cost')?', set per-BOM markup,':'')+' then configure each in Step 2.'+
      '</div>'+
    '</div>'+
  '</div>';
}

function s1AddBom(tmplId){
  undoReset();
  var t=gBom(tmplId);if(!t)return;
  var existing=BLD.boms.findIndex(function(b){return b.tmplId===tmplId;});
  if(existing>=0){if(!confirm('Already added. Add another copy?')){BLD.activeBom=existing;BLD.step=2;go('build');return;}}
  var entry=newBomEntry(t.n);
  entry.tmplId=tmplId;
  entry.specs=t.specs||'';
  entry.items=t.items.map(itemFromTmpl);
  BLD.boms.push(entry);
  BLD.activeBom=BLD.boms.length-1;
  BLD.step=1; // Stay on select template to allow adding more
  go('build');
  toast('\u2713 '+t.n+' added \u2014 '+BLD.boms.length+' BOM(s)');
}

function s1Preview(tmplId){
  var t=gBom(tmplId);if(!t)return;
  var vc=_userCan('view_cost');
  var cost=tmplCost(t);
  var rows=t.items.map(function(it,idx){
    var p=gPr(it.pid),b=gB(it.bid),r=tmplRate(it);
    return '<tr style="border-bottom:1px solid var(--bdr)">'+
      '<td style="padding:5px 8px;color:var(--t3);font-size:11px">'+(idx+1)+'</td>'+
      '<td style="padding:5px 8px;font-weight:600;font-size:12.5px">'+(p?esc(p.n):esc(it.pid))+'</td>'+
      '<td style="padding:5px 8px;font-size:11px;color:var(--t2)">'+(p?esc(p.spec):'')+'</td>'+
      '<td style="padding:5px 8px;font-size:12px">'+(b?esc(b.n):esc(it.bid))+'</td>'+
      '<td style="padding:5px 8px;text-align:center">'+esc(String(it.qty))+'</td>'+
      (vc?'<td style="padding:5px 8px;text-align:right;font-family:monospace'+(r===0?';color:var(--R)':'')+'">'+(r===0?'\u2014':'\u20b9'+fmtm(r))+'</td>'+
      '<td style="padding:5px 8px;text-align:right;font-family:monospace;font-weight:600">\u20b9'+fmtm(round2(it.qty*r))+'</td>':'')+
    '</tr>';
  }).join('');
  openMo(t.n+' \u2014 Preview',   // title is set with textContent: no esc() here
    '<div style="color:var(--t2);font-size:12px;margin-bottom:10px">'+esc(t.specs)+'</div>'+
    '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
    '<thead style="background:var(--s2)"><tr>'+
      '<th style="padding:5px 8px">#</th><th style="padding:5px 8px">Component</th>'+
      '<th style="padding:5px 8px">Spec</th><th style="padding:5px 8px">Brand</th>'+
      '<th style="padding:5px 8px;text-align:center">Qty</th>'+
      (vc?'<th style="padding:5px 8px;text-align:right">Cost rate</th>'+
      '<th style="padding:5px 8px;text-align:right">Total</th>':'')+
    '</tr></thead><tbody>'+rows+'</tbody>'+
    (vc?'<tfoot><tr style="background:var(--Alt)">'+
      '<td colspan="6" style="padding:7px 8px;text-align:right;font-weight:700;color:var(--Adk)">Total Landing</td>'+
      '<td style="padding:7px 8px;text-align:right;font-family:monospace;font-weight:700;color:var(--A)">\u20b9'+fmtm(cost)+'</td>'+
    '</tr></tfoot>':'')+'</table></div>',
    null);
}

/* ═══════════════════════════════════════════════════════════
   STEP 2: BOM EDITOR (MULTI-BOM)
═══════════════════════════════════════════════════════════ */
function rStep2(rows, miss, cost, sell, gstAmt, final, fr, oth){
  // If no BOMs yet, show quick-add UI
  if(!BLD.boms||!BLD.boms.length){
    return '<div class="card p4" style="text-align:center;padding:40px 24px">'+
      '<div style="margin-bottom:12px">' + icon('doc', 'w-8 h-8 text-muted') + '</div>'+
      '<div style="font-size:16px;font-weight:700;color:var(--t0);margin-bottom:8px">No BOMs in this quote yet</div>'+
      '<div style="font-size:13px;color:var(--t2);margin-bottom:20px;line-height:1.6">Go back to <b>Step 1</b> to add standard templates,<br>or start a custom BOM from scratch.</div>'+
      '<div class="flex g2" style="justify-content:center">'+
        '<button onclick="BLD.step=1;go(\'build\')">&#x2190; Select Templates</button>'+
        '<button onclick="addBOM()" class="bA" style="padding:8px 14px;font-size:13px;font-weight:700">+ Add Custom BOM</button>'+
      '</div>'+
    '</div>';
  }
  var ab=aB(), bom=activeBOM();
  var all=calcAllBoms()||{bomSummaries:[],totalCost:0,totalSell:0,unitCost:0,unitSell:0,fr:0,oth:0,gstAmt:0,final:0};
  // The editable table shows ONLY the active BOM (rows of other BOMs used to appear here and edits did nothing)
  var _allRows = rows;
  var _actSum = all.bomSummaries[BLD.activeBom] || all.bomSummaries[0];
  rows = _actSum ? _actSum.rows : [];
  miss = rows.filter(function(r){return r.rate===0;}).length;
  var bomMgn=(bom.margin!==null&&bom.margin!==undefined)?bom.margin:BLD.margin;

  var prodOptsStr='';
  var cats=[]; DB.products.forEach(function(p){if(cats.indexOf(p.cat)<0)cats.push(p.cat);});
  cats.forEach(function(c){
    prodOptsStr+='<optgroup label="'+esc(c)+'">';
    DB.products.filter(function(p){return p.cat===c;}).forEach(function(p){prodOptsStr+='<option value="'+esc(p.id)+'">'+esc(p.n)+'</option>';});
    prodOptsStr+='</optgroup>';
  });

  var rowsHtml=rows.map(function(r,i){
    var prod=gPr(r.pid), isC=(r.cr!==null&&r.cr!==undefined);
    var iMgn=(r.mr!==null&&r.mr!==undefined)?r.mr:bomMgn;
    var rowSell=r.sell;
    // Build brand opts with price-awareness
    var pricedB=ab.filter(function(b){return DB.prices[b.id+'_'+r.pid]!==undefined;});
    var otherB=ab.filter(function(b){return DB.prices[b.id+'_'+r.pid]===undefined;});
    var _dBid=(r.bid&&!ab.some(function(b){return b.id===r.bid;}))?r.bid:null;var _dBOpt='';if(_dBid){var _dBObj=gB(_dBid);_dBOpt='<optgroup label="Disabled"><option value="'+esc(_dBid)+'" selected style="color:var(--t3)">'+((_dBObj)?esc(_dBObj.n):esc(_dBid))+'</option></optgroup>';}var brandOpts=(pricedB.length?'<optgroup label="\u2713 Has Price">'+pricedB.map(function(b){return '<option value="'+esc(b.id)+'"'+(r.bid===b.id?' selected':'')+'>'+esc(b.n)+' \u20b9'+fmt(DB.prices[b.id+'_'+r.pid])+'</option>';}).join('')+'</optgroup>':'')+
      (otherB.length?'<optgroup label="No Price">'+otherB.map(function(b){return '<option value="'+esc(b.id)+'"'+(r.bid===b.id?' selected':'')+' style="color:var(--t3)">'+esc(b.n)+'</option>';}).join('')+'</optgroup>':'');
    var _pv='value="'+esc(r.pid)+'"'; var prodOpts2=prodOptsStr.replace(_pv,function(){return _pv+' selected';});
    return '<tr id="btr'+Safe.num(r.id,0)+'">'+
      '<td style="color:var(--t3);font-size:11px;text-align:center">'+(i+1)+'</td>'+
      '<td><select style="min-width:155px;font-size:12.5px;font-weight:600" onchange="onProd(this,'+Safe.num(r.id,0)+')">'+prodOpts2+'</select>'+
        '<div style="font-size:9.5px;color:var(--t3);padding:1px 4px">'+(prod?esc(prod.spec):'')+'</div></td>'+
      '<td><select id="bbr'+Safe.num(r.id,0)+'" onchange="onBrand('+Safe.num(r.id,0)+',this.value)" title="Brands with price set shown first">'+_dBOpt+brandOpts+'</select></td>'+
      '<td><input type="number" min="0" step="'+Safe.attr(qtyStep(r.pid))+'" value="'+Safe.num(r.qty,0)+'" style="width:60px;text-align:center" id="bqt'+Safe.num(r.id,0)+'" onchange="onQty('+Safe.num(r.id,0)+',this.value)"></td>'+
      (_userCan('view_cost')?'<td style="text-align:right"><div class="flex ic g1" style="justify-content:flex-end">'+
        '<input type="number" min="0" step="0.01" value="'+Safe.num(r.rate,0)+'" id="brt'+Safe.num(r.id,0)+'" class="'+(isC?'cr':'')+'" style="width:72px;text-align:right;font-size:12.5px" onchange="onRate('+Safe.num(r.id,0)+',+this.value)">'+
        (isC?'<span class="rate-reset" onclick="resetRate('+Safe.num(r.id,0)+')" title="Reset to price matrix">&#x21BA;</span>':'')+
      '</div></td>':'')+
      '<td class="mono tx-r" id="bsell'+Safe.num(r.id,0)+'" style="min-width:60px;text-align:right;font-size:12px;color:var(--T)">\u20b9'+fmtm(rowSell)+'</td>'+
      '<td><input value="'+esc(r.note||'')+'" placeholder="Note" style="font-size:11.5px;min-width:70px" onchange="onNote('+Safe.num(r.id,0)+',this.value)"></td>'+
      '<td><button class="xs bR" onclick="delRow('+Safe.num(r.id,0)+')">\u00d7</button></td>'+
    '</tr>';
  }).join('');

  var allSumHtml=BLD.boms.length>1?
    '<div class="card p4 mt3" style="background:var(--s2)">'+
      '<div class="lbl mb2">All BOMs Combined</div>'+
      '<table style="width:100%;font-size:12.5px;border-collapse:collapse">'+
        '<thead><tr style="border-bottom:2px solid var(--bdr)">'+
          '<th style="padding:4px 0;text-align:left;font-weight:700;color:var(--t2)">BOM</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Items</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Qty</th>'+
          (_userCan('view_cost')?'<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Markup</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Cost</th>':'')+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Sell</th>'+
        '</tr></thead><tbody>'+
        all.bomSummaries.map(function(bs,i){
          var bmg=(bs.bom.margin!==null&&bs.bom.margin!==undefined)?bs.bom.margin:BLD.margin;
          var isAct=i===BLD.activeBom;
          return '<tr style="border-bottom:1px solid var(--bdr);'+(isAct?'background:var(--Alt)':'')+'" onclick="switchBOM('+i+')" style="cursor:pointer">'+
            '<td style="padding:4px 0;font-weight:'+(isAct?'700':'500')+';cursor:pointer">'+
            '\u25b6 '+esc(bs.bom.name)+' <button onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()" style="border:none;background:none;cursor:pointer;color:var(--B);font-size:10.5px;padding:1px 4px;font-family:inherit;font-weight:700">[\ud83d\udcca]</button>'+
            '</td>'+
            '<td style="padding:4px 0;text-align:right;color:var(--t2)">'+Safe.num(bs.bom.items.length,0)+'</td>'+
            '<td style="padding:4px 0;text-align:right;color:var(--t2)">'+Safe.num(bs.bomQty,1)+'</td>'+
            (_userCan('view_cost')?'<td style="padding:4px 0;text-align:right;color:var(--A)">'+Safe.num(bmg,0)+'%</td>'+
            '<td style="padding:4px 0;text-align:right;font-family:monospace;color:var(--t2)">\u20b9'+fmtm(bs.cost)+'</td>':'')+
            '<td style="padding:4px 0;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">\u20b9'+fmtm(bs.sell)+'</td>'+
          '</tr>';
        }).join('')+
        '<tr style="border-top:2px solid var(--bdr)">'+
          '<td colspan="'+(_userCan('view_cost')?4:3)+'" style="padding:5px 0;font-weight:700">Combined Total</td>'+
          (_userCan('view_cost')?'<td style="padding:5px 0;text-align:right;font-family:monospace;font-weight:700">\u20b9'+fmtm(all.totalCost)+'</td>':'')+
          '<td style="padding:5px 0;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">\u20b9'+fmtm(all.totalSell)+'</td>'+
        '</tr>'+
      '</tbody></table></div>':
    '';

  return '<div class="bld-grid-2col" style="display:grid;grid-template-columns:1fr 295px;gap:16px;align-items:start">'+
    '<div>'+
      '<div class="card p4 mb3">'+
        '<div class="lbl mb2">Quotation Details</div>'+
        '<div class="gr3 bld-hdr-grid" style="gap:8px;margin-bottom:8px">'+
          '<div><span class="lbl">Quote No.</span><input id="b-qno" value="'+esc(BLD.qno)+'" oninput="BLD.qno=this.value"></div>'+
          '<div><span class="lbl">Date</span><input type="date" id="b-dt" value="'+esc(BLD.date)+'" oninput="BLD.date=this.value"></div>'+
          '<div><span class="lbl">Title</span><input id="b-ttl" value="'+esc(BLD.title)+'" oninput="BLD.title=this.value"></div>'+
        '</div>'+
        '<div class="gr2" style="gap:8px">'+
          '<div><span class="lbl">Customer</span><input id="b-cust" value="'+esc(BLD.customer)+'" oninput="BLD.customer=this.value"></div>'+
          '<div><span class="lbl">Project / Site</span><input id="b-proj" value="'+esc(BLD.project)+'" oninput="BLD.project=this.value"></div>'+
        '</div>'+
      '</div>'+
      '<div class="card" style="overflow:hidden">'+
        '<div style="display:flex;align-items:center;border-bottom:1.5px solid var(--bdr);overflow-x:auto;background:var(--s1)">'+
          bomTabsHtml()+
        '</div>'+
        '<div class="bom-toolbar">'+'<div class="bom-toolbar-left">'+'<input value="'+esc(bom.name)+'" style="border:none;background:transparent;font-weight:700;font-size:13px;color:var(--t0);outline:none;min-width:80px;max-width:160px" oninput="renameBOM(BLD.activeBom,this.value)">'+'<span class="tx-xs tx-m" style="white-space:nowrap">'+(bom.items||[]).length+' items</span>'+(miss?'<span class="tag tR">&#9888; '+miss+' missing</span>':((bom.items||[]).length?'<span class="tag tT">&#10003; Ready</span>':''))+'</div>'+'<div class="bom-toolbar-right">'+'<span class="lbl" style="margin:0;white-space:nowrap">QTY</span>'+'<div style="display:inline-flex;align-items:center;border:1.5px solid var(--bdr);border-radius:var(--r);overflow:hidden">'+'<button onclick="setBomQty(BLD.activeBom,Math.max(1,(activeBOM().qty||1)-1))" style="border:none;background:var(--s1);cursor:pointer;padding:2px 8px;font-size:14px;line-height:1;color:var(--t1);font-weight:700">&minus;</button>'+'<input type="number" value="'+(Safe.num(bom.qty,1)||1)+'" min="1" style="width:36px;text-align:center;font-size:12.5px;font-weight:700;border:none;border-left:1.5px solid var(--bdr);border-right:1.5px solid var(--bdr);padding:2px 0" onchange="setBomQty(BLD.activeBom,+this.value)">'+'<button onclick="setBomQty(BLD.activeBom,(activeBOM().qty||1)+1)" style="border:none;background:var(--s1);cursor:pointer;padding:2px 8px;font-size:14px;line-height:1;color:var(--t1);font-weight:700">+</button>'+'</div>'+(_userCan('view_cost')?'<span class="lbl" style="margin:0;white-space:nowrap">&#8226; BOM MARKUP%</span>'+'<input type="number" value="'+Safe.num(bom.margin,'')+'" min="0" max="100" placeholder="'+Safe.num(BLD.margin,'')+'" style="width:52px;text-align:center;font-size:12px;padding:3px 4px;border:1.5px solid var(--bdr);border-radius:var(--r);background:var(--s0)" onchange="setBomMargin(BLD.activeBom,this.value)">':'')+'<select id="bb-b" style="font-size:12px;max-width:120px;padding:3px 8px;border:1.5px solid var(--bdr);border-radius:var(--r);background:var(--s0)"><option value="">Batch Brand&hellip;</option>'+ab.map(function(b){return '<option value="'+esc(b.id)+'">'+esc(b.n)+'</option>';}).join('')+'</select>'+'<button class="sm" onclick="batchBrand()">Apply</button>'+'<button class="sm" onclick="addRow()">+ Row</button>'+'<button class="sm bR" onclick="clearBom()">Clear</button>'+'<button class="sm" onclick="saveBomAsTemplate()" title="Save as template">&#128190; Tmpl</button>'+'<button class="sm" onclick="refreshPrices()" title="Re-read rates from the Price Matrix (a saved quote keeps its frozen rates until you click this)">&#8635; Refresh prices</button>'+(_userCan('view_cost')?'<button class="sm bB" onclick="showBomBreakdownForQuote(BLD.activeBom)" title="Cost breakdown">&#128202; Breakdown</button>':'')+'</div>'+'</div>'+((bom.items||[]).length>0?
          '<div style="overflow-x:auto"><table class="bom-t" id="bom-table">'+
            '<thead><tr>'+
              '<th style="width:22px">#</th><th style="min-width:155px">Product</th>'+
              '<th style="min-width:100px">Brand</th><th style="width:55px;text-align:center">Qty</th>'+
              (_userCan('view_cost')?'<th style="width:90px;text-align:right">Cost rate \u20b9</th>':'')+
              '<th style="width:85px;text-align:right">Sell \u20b9</th>'+
              '<th style="min-width:80px">Note</th><th style="width:28px"></th>'+
            '</tr></thead>'+
            '<tbody id="bom-tb">'+rowsHtml+'</tbody>'+
          '</table></div>'+
          '<button class="add-row-btn" onclick="addRow()">\uff0b Add Row</button>'
        :
          '<div class="empty" style="padding:24px">'+
            '<div class="empty-ico">\ud83d\udccb</div>'+
            '<div class="fw6">Empty BOM</div>'+
            '<div class="tx-sm mt2">Add rows manually or go back to Step 1 to load a template</div>'+
            '<button class="sm mt3" onclick="addRow()">+ Add Row</button>'+
          '</div>'
        )+
      '</div>'+
      allSumHtml+
    '</div>'+
    '<div class="sum">'+
      '<div class="fw7 tx-sm mb1">Summary'+(BLD.boms.length>1?' ('+BLD.boms.length+' BOMs)':'')+' </div>'+
      (BLD.boms.length>1?'<div style="font-size:11.5px;color:var(--B);padding:5px 8px;background:var(--Blt);border-radius:var(--r);margin-bottom:4px">'+BLD.boms.length+' BOMs combined</div>':'')+
      (_userCan('view_cost')?'<div class="sum-row"><span class="tx-m tx-sm">Total Landing (cost)</span><span class="sum-v" id="sc">\u20b9'+fmtm(all.totalCost)+'</span></div>':'')+
      '<div class="sum-row tx-sm"><span class="tx-m">Total Selling (BOMs)</span><span class="sum-v tx-T fw6" id="ss">\u20b9'+fmtm(all.totalSell)+'</span></div>'+
      '<div class="sum-row tx-sm"><span class="flex ic g2"><input type="checkbox" id="gst-c" '+(BLD.gst?'checked':'')+' onchange="setGst(this.checked)"><label for="gst-c" style="cursor:pointer" id="gst-c-lbl">'+esc(gstLabel())+'</label></span><span class="sum-v tx-xs" id="sg">'+(BLD.gst?'\u20b9'+fmtm(all.gstAmt):'not added')+'</span></div>'+
      '<div class="sum-total"><span class="fw7">NET PAYABLE</span><span class="sum-v" id="sf">\u20b9'+fmtm(all.final)+'</span></div>'+
      '<div class="tx-xs tx-m" style="margin-top:4px">Includes freight, other charges, discount and round-off from Pricing &amp; Terms.</div>'+
      (_userCan('view_cost')?'<div class="lbl mt3">Default Markup % (on cost)</div>'+
      '<div class="mg-row"><input type="range" id="mg-rng" min="0" max="80" value="'+Safe.num(BLD.margin,0)+'" oninput="BLD.margin=+this.value;var e=document.getElementById(\'mg-val\');if(e)e.textContent=this.value+\'%\';updSum()"><div class="mg-val" id="mg-val">'+Safe.num(BLD.margin,0)+'%</div></div>':'')+
      rBreak(_allRows)+
    '<div style="display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button class="sm bG" onclick="BLD.step=1;go(\'build\')">← Back</button>'+
      '<div style="flex:1"></div>'+
      '<button class="sm bT" onclick="saveBomAsTemplate()"> Save Template</button>'+
      '<button class="bA sm" onclick="stepNext(2)">Pricing & Terms </button>'+
    '</div>'+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   STEP 3: PRICING & TERMS (FIXED FOR MULTI-BOM)
═══════════════════════════════════════════════════════════ */
function bldGstRate() { return totalsOpts(BLD).gstRate; }
function gstLabel() { return 'Add GST @ ' + bldGstRate() + '%'; }
/* Text under the GST checkbox. The rate is FROZEN on the quote when it is saved; if the company rate is different now, say so (QA 1, Q1-6). */
function gstNoteText() {
  var saved = bldGstRate(), co = coGstRate();
  var base = BLD.gst ? 'GST is calculated once on the taxable amount (BOMs + freight + other − discount).' : 'GST is OFF: prices are ex-GST and the quote prints without a GST line. Tick to add.';
  return base + (saved !== co ? ' GST ' + saved + '% (saved). Company rate is now ' + co + '%.' : ' GST rate ' + saved + '% (set in Company Profile).');
}
/* Writes the note and, when the saved rate differs from the company rate, a [Use xx%] button after it (DOM only, text never markup). */
function _gstRateNote() {
  var el = document.getElementById('s3-gst-note'); if (!el) return;
  el.textContent = gstNoteText();
  var co = coGstRate();
  if (bldGstRate() === co) return;
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'sm'; b.id = 's3-gst-use'; b.style.marginLeft = '8px';
  b.textContent = 'Use ' + co + '%';
  b.addEventListener('click', useCompanyGstRate);
  el.appendChild(b);
}
function useCompanyGstRate() {
  bldSnap('Use company GST rate');
  BLD.gstRate = coGstRate();
  autoSaveSchedule();
  updSum();
  toast('GST rate set to ' + BLD.gstRate + '% (the company rate)');
}
function setGst(on) {
  BLD.gst = !!on;
  bldSnapDebounced('Set GST');
  autoSaveSchedule();
  updSum();
}

function rStep3(totalCost, totalSell, fr, oth, gstAmt, final) {
  var all = calcAllBoms();
  var T = all.totals;
  var vc = _userCan('view_cost');
  var ncols = vc ? 7 : 5;

  /* ── one row per BOM ── */
  var bomRows = all.bomSummaries.map(function(bs, i){
    var bom = bs.bom;
    var bmg = (bom.margin !== null && bom.margin !== undefined) ? bom.margin : BLD.margin;
    var isActive = i === BLD.activeBom;
    return '<tr style="border-bottom:1px solid var(--bdr);cursor:pointer;'+(isActive?'background:var(--Alt)':'')+'" onclick="switchBOM('+i+')">'+
      '<td style="padding:9px 12px;font-weight:700;font-size:13px;color:var(--o-text)">'+
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+
        '▶ '+esc(bom.name)+(isActive?'<span class="tag tA" style="font-size:9.5px">Active</span>':'')+
        (vc?'<button onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()" style="border:none;background:var(--Blt);color:var(--B);cursor:pointer;font-size:10.5px;padding:2px 7px;border-radius:10px;font-family:inherit;font-weight:700" title="Cost breakdown">📊 Breakdown</button>':'')+
        '</div>'+
      '</td>'+
      '<td style="padding:9px 12px;text-align:center;font-weight:600;color:var(--t2)">'+Safe.num(bom.items.length,0)+'</td>'+
      '<td style="padding:8px 10px;text-align:center">'+
        '<div style="display:inline-flex;align-items:center;border:1.5px solid var(--bdr);border-radius:var(--r);overflow:hidden">'+
        '<button onclick="setBomQty('+i+',Math.max(1,(BLD.boms['+i+'].qty||1)-1));event.stopPropagation()" style="border:none;background:var(--s2);cursor:pointer;padding:3px 7px;font-size:13px;line-height:1;font-weight:700;color:var(--t1)">−</button>'+
        '<input type="number" id="s3-bom-qty-'+i+'" value="'+(Safe.num(bom.qty,1)||1)+'" min="1" step="1" style="width:42px;text-align:center;border:none;border-left:1.5px solid var(--bdr);border-right:1.5px solid var(--bdr);padding:3px 0;background:var(--sf);font-family:var(--ft);font-size:13px;font-weight:700" onchange="setBomQty('+i+',this.value);event.stopPropagation()" oninput="setBomQty('+i+',this.value,true);event.stopPropagation()" onclick="event.stopPropagation()">'+
        '<button onclick="setBomQty('+i+',(BLD.boms['+i+'].qty||1)+1);event.stopPropagation()" style="border:none;background:var(--s2);cursor:pointer;padding:3px 7px;font-size:13px;line-height:1;font-weight:700;color:var(--t1)">+</button>'+
        '</div>'+
      '</td>'+
      (vc?
      '<td style="padding:9px 12px;text-align:center">'+
        '<div style="display:flex;align-items:center;justify-content:center;gap:4px">'+
          '<input type="number" value="'+Safe.num(bmg,0)+'" min="0" max="100" '+
            'style="width:56px;text-align:center;padding:4px 6px;background:var(--Alt);font-family:var(--ft);font-size:13px;font-weight:700;border:1.5px solid var(--A);border-radius:var(--r);color:var(--Adk)" '+
            'title="BOM markup % on cost" '+
            'onchange="setBomMargin('+i+',this.value)" '+
            'onclick="event.stopPropagation()">'+
          '<span style="font-size:12px;font-weight:700;color:var(--A)">%</span>'+
        '</div>'+
      '</td>'+
      '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:13px;color:var(--t2)" id="s3-bom-ucost-'+i+'">₹'+fmtm(bs.unitCost)+'</td>':'')+
      '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:13px;color:var(--t1)" id="s3-bom-usell-'+i+'">₹'+fmtm(bs.unitSell)+'</td>'+
      '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:14px;font-weight:700;color:var(--T)" id="s3-bom-sell-'+i+'">₹'+fmtm(bs.sell)+'</td>'+
    '</tr>';
  }).join('');

  /* charge rows live in their OWN tbody and are never re-rendered: only their text / visibility changes */
  function chargeRow(id, label, bg, color, on, val) {
    return '<tr id="'+esc(id)+'" style="border-bottom:1px solid var(--bdr);background:'+Safe.css(bg)+(on?'':';display:none')+'">'+
      '<td colspan="'+(ncols-1)+'" style="padding:8px 14px;color:'+Safe.css(color)+';font-weight:700" id="'+esc(id)+'-l">'+esc(label)+'</td>'+
      '<td style="padding:8px 12px;text-align:right;font-family:var(--mn,monospace);font-size:13px;font-weight:700;color:'+Safe.css(color)+'" id="'+esc(id)+'-v">'+esc(val)+'</td>'+
    '</tr>';
  }

  var chargesCard =
      '<div class="card" style="padding:0;overflow:hidden;margin-bottom:10px">'+
        '<div class="mo-section-hdr" style="padding:10px 16px 9px;border-bottom:1.5px solid var(--bd2)">'+
          '<span class="mo-section-ico">&#x1F4B0;</span>'+
          '<span class="mo-section-title">Charges &amp; Tax</span>'+
        '</div>'+
        '<div style="padding:12px 16px 14px">'+
          '<div class="gr2" style="gap:10px;margin-bottom:10px">'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Freight ₹</span>'+
              '<input type="number" id="s3-fr" class="finp" value="'+Safe.num(T.freight,0)+'" min="0" step="0.01" onchange="setCharge(\'freight\',this.value,true)" oninput="setCharge(\'freight\',this.value)">'+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Other Charges ₹</span>'+
              '<input type="number" id="s3-oth" class="finp" value="'+Safe.num(T.other,0)+'" min="0" step="0.01" onchange="setCharge(\'other\',this.value,true)" oninput="setCharge(\'other\',this.value)">'+
            '</div>'+
          '</div>'+
          '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">'+
            '<span class="lbl" style="min-width:90px">Discount</span>'+
            '<input type="number" id="s3-discount" value="'+Safe.num(numOr(BLD.discount,0),0)+'" min="0" step="0.01" style="width:90px;text-align:right;padding:6px 10px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);font-size:13px;font-family:var(--ft);background:var(--sf)" onchange="setDiscount(this.value,true)" oninput="setDiscount(this.value)">'+
            '<select id="s3-disc-type" style="padding:6px 8px" onchange="setDiscType(this.value)">'+
              '<option value="percent"'+(BLD.discType==='amount'?'':' selected')+'>% of BOM subtotal</option>'+
              '<option value="amount"'+(BLD.discType==='amount'?' selected':'')+'>₹ amount</option>'+
            '</select>'+
            '<span id="s3-disc" style="margin-left:auto;font-family:monospace;font-weight:700;color:var(--R)">—</span>'+
          '</div>'+
          '<div style="padding:9px 12px;background:var(--Alt);border-radius:var(--ui-r2)">'+
            '<div style="display:flex;align-items:center;gap:8px">'+
              '<input type="checkbox" id="s3-gst" '+(BLD.gst?'checked':'')+' onchange="setGst(this.checked)" style="accent-color:var(--A);width:16px;height:16px">'+
              '<label for="s3-gst" id="s3-gst-lbl" style="cursor:pointer;font-size:13px;font-weight:600">'+esc(gstLabel())+'</label>'+
              '<span class="mono" style="margin-left:auto;font-size:13px;font-weight:600;color:var(--A)" id="sg">'+(BLD.gst?'₹'+fmtm(T.gst):'not added')+'</span>'+
            '</div>'+
            '<div class="tx-xs tx-m" style="margin-top:4px" id="s3-gst-note">'+esc(gstNoteText())+'</div>'+
          '</div>'+
        '</div>'+
      '</div>';

  var customerCard =
      '<div class="card" style="padding:0;overflow:hidden">'+
        '<div class="mo-section-hdr" style="padding:10px 16px 9px;border-bottom:1.5px solid var(--bd2)">'+
          '<span class="mo-section-ico">&#x1F464;</span>'+
          '<span class="mo-section-title">Customer &amp; Terms</span>'+
        '</div>'+
        '<div style="padding:12px 16px 14px">'+
          '<div class="gr2" style="gap:10px;margin-bottom:10px">'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Customer</span>'+
              '<input id="s3-cust" class="finp" value="'+esc(BLD.customer)+'" oninput="BLD.customer=this.value">'+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Project / Site</span>'+
              '<input id="s3-proj" class="finp" value="'+esc(BLD.project)+'" oninput="BLD.project=this.value">'+
            '</div>'+
          '</div>'+
          '<div style="margin-bottom:10px">'+
            '<span class="lbl" style="display:block;margin-bottom:4px">Site Address</span>'+
            '<input id="s3-site" class="finp" value="'+esc(BLD.site||'')+'" oninput="BLD.site=this.value">'+
          '</div>'+
          '<div class="gr3" style="gap:10px">'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Payment Terms</span>'+
              '<input id="s3-terms" class="finp" value="'+esc(BLD.terms)+'" oninput="BLD.terms=this.value">'+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Delivery</span>'+
              '<input id="s3-del" class="finp" value="'+esc(BLD.delivery)+'" oninput="BLD.delivery=this.value">'+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Validity</span>'+
              '<input id="s3-val" class="finp" value="'+esc(BLD.validity)+'" oninput="BLD.validity=this.value">'+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';

  function sumRow(id, label, color, on, val) {
    return '<div id="'+esc(id)+'" style="display:'+(on?'flex':'none')+';justify-content:space-between;font-size:12.5px;'+(color?'color:'+Safe.css(color):'')+'"><span style="color:var(--t2)" id="'+esc(id)+'-l">'+esc(label)+'</span><span class="mono fw6" id="'+esc(id)+'-v">'+esc(val)+'</span></div>';
  }

  return '<div class="bld-grid-2col s3-grid" style="display:grid;grid-template-columns:1fr 280px;gap:16px;align-items:start">'+

    /* ── LEFT COLUMN ── */
    '<div style="display:flex;flex-direction:column;gap:14px">'+

      '<div class="card" style="overflow:hidden;background:var(--Alt);border-color:var(--Amd)">'+
        '<div style="padding:11px 14px;font-size:10.5px;font-weight:800;color:var(--Adk);text-transform:uppercase;letter-spacing:.07em;border-bottom:1.5px solid var(--Amd)">All BOMs Combined</div>'+
        '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">'+
          '<thead><tr style="background:var(--s2)">'+
            '<th style="padding:8px 14px;text-align:left;font-size:11px;font-weight:700;color:var(--t2)">BOM</th>'+
            '<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:60px">Items</th>'+
            '<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:100px">BOM Qty</th>'+
            (vc?'<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:90px">Markup %</th>'+
            '<th style="padding:8px 12px;text-align:right;font-size:11px;font-weight:700;color:var(--t2);width:100px">Unit Cost</th>':'')+
            '<th style="padding:8px 12px;text-align:right;font-size:11px;font-weight:700;color:var(--t2);width:100px">Unit Sell</th>'+
            '<th style="padding:8px 12px;text-align:right;font-size:11px;font-weight:700;color:var(--t2);width:110px">Total Sell</th>'+
          '</tr></thead>'+
          '<tbody id="s3-bom-rows">'+bomRows+'</tbody>'+
          '<tbody id="s3-charge-rows">'+
            chargeRow('s3r-fr','Freight Charges','var(--s2)','var(--t2)',T.freight>0,'\u20b9'+fmtm(T.freight))+
            chargeRow('s3r-oth','Other Charges','var(--s2)','var(--t2)',T.other>0,'\u20b9'+fmtm(T.other))+
            chargeRow('s3r-disc','Discount'+(T.discountType==='percent'?' ('+Safe.num(T.discountPct,0)+'% of BOM subtotal)':' (amount)'),'var(--Rlt)','var(--R)',T.discount>0,'−\u20b9'+fmtm(T.discount))+
          '</tbody>'+
          '<tfoot><tr style="background:var(--s3);border-top:2px solid var(--Amd)">'+
            '<td colspan="'+(ncols-1)+'" style="padding:10px 14px;font-weight:800;font-size:13px;color:var(--Adk)">BOM Subtotal (before freight, other, discount, GST)</td>'+
            '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:15px;font-weight:800;color:var(--T)" id="s3-sell-total">₹'+fmtm(T.subtotal)+'</td>'+
          '</tr></tfoot>'+
        '</table></div>'+
      '</div>'+

      chargesCard+
      customerCard+

    '</div>'+

    /* ── RIGHT: LIVE TOTAL PANEL ── */
    '<div style="position:sticky;top:0">'+
      '<div class="card p4" style="background:var(--s2)">'+
        '<div class="fw7 tx-sm mb3" style="font-size:13.5px">Quote Summary</div>'+

        (vc?
        '<div style="margin-bottom:14px">'+
          '<div class="lbl mb2">Default Markup % (quote-level, on cost)</div>'+
          '<div class="flex ic g2">'+
            '<input type="range" id="mg-rng" min="0" max="80" value="'+Safe.num(BLD.margin,0)+'" style="flex:1;accent-color:var(--A)" oninput="BLD.margin=Math.max(0,+this.value||0);updSum()">'+
            '<div style="font-size:14px;font-weight:800;color:var(--A);min-width:40px;text-align:right" id="mg-val">'+Safe.num(BLD.margin,0)+'%</div>'+
          '</div>'+
          '<div style="font-size:11px;color:var(--t3);margin-top:3px">Applies to BOMs with no markup of their own</div>'+
        '</div>':'')+

        '<div style="display:flex;flex-direction:column;gap:7px;padding:12px;background:var(--s0);border-radius:var(--r2);border:1.5px solid var(--bdr)">'+
          (vc?'<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">Total Landing (cost)</span><span class="mono fw6" id="sc">₹'+fmtm(T.cost)+'</span></div>'+
          '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">Markup earned</span><span class="mono fw6 tx-A" id="s3-blended">\u20b9'+fmtm(round2(T.subtotal-T.cost))+(T.cost>0?' ('+(Math.round((T.subtotal-T.cost)/T.cost*1000)/10)+'%)':'')+'</span></div>'+
          '<div style="border-top:1px solid var(--bdr)"></div>':'')+
          '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">BOM subtotal</span><span class="mono fw6" id="s3-sub">₹'+fmtm(T.subtotal)+'</span></div>'+
          sumRow('s3p-fr','+ Freight','',T.freight>0,'\u20b9'+fmtm(T.freight))+
          sumRow('s3p-oth','+ Other charges','',T.other>0,'\u20b9'+fmtm(T.other))+
          sumRow('s3p-disc','− Discount','var(--R)',T.discount>0,'−\u20b9'+fmtm(T.discount))+
          '<div style="border-top:1px solid var(--bdr);padding-top:7px;display:flex;justify-content:space-between;font-size:13px"><span style="font-weight:600;color:var(--T)">Selling (ex-GST)</span><span class="mono fw7 tx-T" id="s3-sell" style="font-size:14px">₹'+fmtm(T.taxable)+'</span></div>'+
          '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)" id="sg2-l">'+(BLD.gst?'+ GST @ '+Safe.num(T.gstRate,0)+'%':'GST: not added')+'</span><span class="mono" id="sg2">'+(BLD.gst?'₹'+fmtm(T.gst):'—')+'</span></div>'+
          sumRow('s3p-ro','Round off','',T.roundOff!==0,(T.roundOff>0?'+':'−')+'\u20b9'+fmtm(Math.abs(T.roundOff)))+
        '</div>'+

        '<div style="margin-top:12px;padding:13px 14px;background:var(--A);border-radius:var(--r2);display:flex;justify-content:space-between;align-items:center">'+
          '<span style="color:var(--s0);font-weight:800;font-size:13px;letter-spacing:.04em">NET PAYABLE</span>'+
          '<span class="mono" style="color:var(--s0);font-size:20px;font-weight:900" id="sf">₹'+fmtm(T.payable)+'</span>'+
        '</div>'+
        '<div style="margin-top:10px"><button class="sm" onclick="refreshPrices()" title="Re-read rates from the Price Matrix">&#8635; Refresh prices</button></div>'+
        '<div style="display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
          '<button class="sm bG" onclick="BLD.step=2;go(\'build\')">← Configure BOM</button>'+
          '<div style="flex:1"></div>'+
          '<button class="bT sm" onclick="saveQuote()"> Save Quote</button>'+
          '<button class="bA sm" onclick="stepNext(3)">Review </button>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}

/* Charges / discount setters: update the numbers only - never re-render rows or touch the focused input. */
function setCharge(key, val, commit) {
  var n = (val === '' || val === null || isNaN(+val)) ? 0 : Math.max(0, +val);
  BLD[key] = n;
  bldSnapDebounced('Set ' + key);
  autoSaveSchedule();
  if (commit) {
    var el = document.getElementById(key === 'freight' ? 's3-fr' : 's3-oth');
    if (el && +el.value !== n) el.value = n;
  }
  updSum();
}
function setDiscount(val, commit) {
  var n = (val === '' || val === null || isNaN(+val)) ? 0 : Math.max(0, +val);
  if (BLD.discType !== 'amount') n = Math.min(n, 100);
  BLD.discount = n;
  bldSnapDebounced('Set discount');
  autoSaveSchedule();
  if (commit) {
    var di = document.getElementById('s3-discount');
    if (di && +di.value !== n) di.value = n;
  }
  updSum();
}
/* Switching % <-> amount converts the discount on the BOM subtotal (the base computeTotals uses) instead of resetting it to 0 (QA 1, Q1-8). */
function setDiscType(t) {
  var nt = (t === 'amount') ? 'amount' : 'percent';
  var cur = BLD.discType === 'amount' ? 'amount' : 'percent';
  var di = document.getElementById('s3-discount');
  if (nt === cur) { BLD.discType = nt; return; }
  bldSnapDebounced('Set discount type');
  var sub = calcQuoteTotals(BLD).subtotal, old = Math.max(0, numOr(BLD.discount, 0)), conv;
  if (nt === 'amount') conv = round2(sub * Math.min(old, 100) / 100);
  else conv = sub > 0 ? Math.min(100, round2(Math.min(old, sub) / sub * 100)) : 0;
  BLD.discType = nt;
  BLD.discount = conv;
  if (di) di.value = conv;
  if (old > 0) toast('Discount converted: ' + (nt === 'amount' ? '₹' + fmtm(conv) : conv + '%'), 'info');
  autoSaveSchedule();
  updSum();
}

/* ═══════════════════════════════════════════════════════════
   STEP 4: REVIEW
═══════════════════════════════════════════════════════════ */
function rStep4() {
  var all = calcAllBoms();
  var T = all.totals;
  var vc = _userCan('view_cost');

  var bomTables = all.bomSummaries.map(function(bs, bi){
    if (!(bs.bom.items || []).length) return '';
    var multi = bs.bomQty > 1;
    var header =
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;margin-top:'+(bi?'16px':'0')+'px;flex-wrap:wrap;gap:6px">'+
        '<div style="font-size:13px;font-weight:700;color:var(--t0)">'+(bi+1)+'. '+esc(bs.bom.name)+(multi?' <span class="tag tA" style="font-size:10px">× '+Safe.num(bs.bomQty,1)+' boxes</span>':'')+'</div>'+
        '<div style="font-size:11.5px;font-family:monospace;color:var(--t2)">'+Safe.num(bs.bom.items.length,0)+' items'+
          (vc?' · Cost ₹'+fmtm(bs.cost):'')+
          ' · '+(multi?'₹'+fmtm(bs.unitSell)+' × '+Safe.num(bs.bomQty,1)+' = ':'')+'<b style="color:var(--T)">₹'+fmtm(bs.sell)+'</b></div>'+
      '</div>';
    var rows = bs.rows.map(function(r, i){
      var p = gPr(r.pid), b = gB(r.bid);
      return '<tr style="border-bottom:1px solid var(--bdr)">'+
        '<td style="padding:5px 8px;color:var(--t3);font-size:11px">'+(i+1)+'</td>'+
        '<td style="padding:5px 8px"><div style="font-weight:600;font-size:13px">'+(p?esc(p.n):esc(r.pid))+'</div>'+
          '<div style="font-size:10px;color:var(--t3)">'+(p?esc(p.spec):'')+'</div></td>'+
        '<td style="padding:5px 8px;color:var(--t2);font-size:12px">'+(b?esc(b.n):esc(r.bid))+'</td>'+
        '<td style="padding:7px 10px;text-align:center;font-weight:600">'+esc(String(r.qty))+'</td>'+
        (vc?'<td style="padding:5px 8px;text-align:right;font-family:monospace">₹'+fmtm(r.rate)+'</td>':'')+
        '<td style="padding:5px 8px;text-align:right;font-family:monospace">₹'+fmtm(r.unitSell)+'</td>'+
        '<td style="padding:5px 8px;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">₹'+fmtm(r.sell)+'</td>'+
      '</tr>';
    }).join('');
    return header+
      '<div style="border:1.5px solid var(--bdr);border-radius:var(--r2);overflow:hidden;margin-bottom:8px">'+
        '<table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
          '<thead style="background:var(--s2)"><tr>'+
            '<th style="padding:5px 8px;width:22px">#</th>'+
            '<th style="padding:5px 8px">Component</th>'+
            '<th style="padding:5px 8px;width:80px">Brand</th>'+
            '<th style="padding:5px 8px;width:50px;text-align:center">Qty</th>'+
            (vc?'<th style="padding:5px 8px;width:85px;text-align:right">Cost rate ₹</th>':'')+
            '<th style="padding:5px 8px;width:85px;text-align:right">Sell rate ₹</th>'+
            '<th style="padding:5px 8px;width:95px;text-align:right">Amount ₹</th>'+
          '</tr></thead>'+
          '<tbody>'+rows+'</tbody>'+
        '</table>'+
      '</div>';
  }).join('');

  // label / val are MARKUP built right here (our words, numbers, esc()'d names, a <b>); style is a keyword, never CSS text from outside
  function s4Line(label, val, style) {
    return '<tr'+(style==='top'?' style="border-top:1px solid var(--bdr)"':style==='disc'?' style="background:var(--Rlt);color:var(--R)"':'')+'><td style="padding:3px 0;color:var(--t2)">'+Safe.raw(label)+'</td><td class="mono tx-r">'+Safe.raw(val)+'</td></tr>';
  }
  var multiBom = all.bomSummaries.length > 1;
  var totalsTable =
    '<table style="width:100%;font-size:13px">'+
      Safe.raw(multiBom ? all.bomSummaries.map(function(bs, bi){   // each row: s4Line(markup built from esc()'d names and numbers)
        return s4Line((bi+1)+'. '+esc(bs.bom.name)+(bs.bomQty>1?' × '+Safe.num(bs.bomQty,1):''), '₹'+fmtm(bs.sell));
      }).join('') : '')+
      s4Line('BOM subtotal', '₹'+fmtm(T.subtotal), multiBom?'top':'')+
      (T.freight?s4Line('+ Freight','₹'+fmtm(T.freight)):'')+
      (T.other?s4Line('+ Other charges','₹'+fmtm(T.other)):'')+
      (T.discount>0?s4Line('− Discount'+(T.discountType==='percent'?' ('+Safe.num(T.discountPct,0)+'%)':''),'−₹'+fmtm(T.discount),'disc'):'')+
      s4Line('<b>Selling (ex-GST)</b>', '<b>₹'+fmtm(T.taxable)+'</b>', 'top')+
      (T.gstEnabled?s4Line('+ GST @ '+Safe.num(T.gstRate,0)+'%','₹'+fmtm(T.gst)):s4Line('GST','not added (prices are ex-GST)'))+
      (T.roundOff?s4Line('Round off',(T.roundOff>0?'+':'−')+'₹'+fmtm(Math.abs(T.roundOff))):'')+
      '<tr style="background:var(--Alt)"><td style="padding:5px 8px;font-weight:700;font-size:14px;color:var(--Adk)">NET PAYABLE</td><td class="mono fw7" style="padding:5px 8px;text-align:right;font-size:17px;color:var(--A)">₹'+fmtm(T.payable)+'</td></tr>'+
    '</table>';

  return '<div class="card" style="overflow:hidden;margin-bottom:14px">'+
    '<div class="s4-header" style="background:var(--t0);padding:16px 22px;color:#fff">'+
      '<div class="flex ic jb">'+
        '<div><div style="font-size:20px;font-weight:800;color:var(--Amd)">☀ '+esc(CO.name)+'</div>'+
          '<div style="font-size:11px;color:rgba(255,255,255,.35);margin-top:2px">'+esc(CO.tagline)+' · '+esc((CO.address||'').split(',')[0])+'</div></div>'+
        '<div style="text-align:right">'+
          '<div style="font-size:15px;font-weight:700;letter-spacing:.08em">QUOTATION</div>'+
          '<div class="mono" style="color:var(--Amd);font-size:13px;margin-top:3px">'+esc(BLD.qno)+'</div>'+
          '<div style="font-size:11px;color:rgba(255,255,255,.4);margin-top:2px">'+esc(BLD.date)+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="flex g4 mt3 fw">'+
        [['Customer',BLD.customer],['Project',BLD.project],['Product',BLD.title],['Validity',BLD.validity]].map(function(kv){
          return '<div><div style="font-size:9.5px;color:rgba(255,255,255,.35);font-weight:700;text-transform:uppercase;letter-spacing:.05em">'+esc(kv[0])+'</div><div style="font-size:13px;font-weight:600">'+esc(kv[1]||'—')+'</div></div>';
        }).join('')+
      '</div>'+
    '</div>'+
    '<div style="padding:14px 22px">'+bomTables+'</div>'+
    '<div style="padding:0 22px 14px">'+
      totalsTable+
      '<div style="font-size:11.5px;color:var(--t2);margin-top:8px;line-height:1.7">'+
        '<b>Payment:</b> '+esc(BLD.terms)+'  |  <b>Delivery:</b> '+esc(BLD.delivery)+'  |  <b>Validity:</b> '+esc(BLD.validity)+
      '</div>'+
    '</div>'+
    '<div style="display:flex;gap:12px;margin:0 22px 14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button class="sm bG" onclick="BLD.step=3;go(\'build\')">← Pricing & Terms</button>'+
      '<div style="flex:1"></div>'+
      '<button class="bA sm" onclick="saveQuote()"> Save</button>'+
      '<button class="sm no-print" onclick="printWithBOMSelector()"> Print Quotation</button>'+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   UPDATED rBuild (FIX DISPATCH)
═══════════════════════════════════════════════════════════ */
function rBuild() {
  var s=Math.min(4,Math.max(1,Math.round(Safe.num(BLD.step,1))));   // BLD may come from a restored draft: the step is always a number 1-4
  var all=calcAllBoms();
  var rows=(all.bomSummaries&&all.bomSummaries.length)?all.bomSummaries.flatMap(function(bs){return bs.rows||[];}):[];
  var cost=all.totalCost||0, sell=all.totalSell||0, fr=all.fr||0, oth=all.oth||0, gstAmt=all.gstAmt||0, final=all.final||0;
  var miss=rows.filter(function(r){return r.rate===0;}).length;
  var STEPS=['Select Template','Configure BOM','Pricing & Terms','Review'];
  return '<div class="wiz"><div class="wiz-hdr"><div class="wiz-ttl">\u2699 Estimate Wizard \u2014 '+esc(STEPS[s-1])+'</div></div>'+
    '<div class="wiz-steps">'+
      STEPS.map(function(txt,i){return '<div class="ws'+(s===i+1?' active':s>i+1?' done':'')+'" onclick="stepNav('+(i+1)+')"><div class="ws-num">'+(s>i+1?'\u2713':i+1)+'</div><div class="ws-txt">'+esc(txt)+'</div></div>'+(i<3?'<div class="ws-sep"></div>':'');}).join('')+
    '</div></div>'+
    '<div style="height:3px;background:var(--s3);overflow:hidden"><div style="height:100%;background:linear-gradient(90deg,var(--A),var(--Amd));width:'+Math.round(s/4*100)+'%;transition:width .4s ease"></div></div>'+
    '<div id="wiz-body">'+
      (s===1?rStep1():s===2?rStep2(rows,miss,cost,sell,gstAmt,final,fr,oth):s===3?rStep3(all.totalCost,all.totalSell,all.fr,all.oth,all.gstAmt,all.final):rStep4())+
    '</div>';
}

/* ═══════════════════════════════════════════════════════════
   stepNext FIX
═══════════════════════════════════════════════════════════ */
function stepNext(s) {
  if(s===1){
    // Allow proceeding with empty BOMs — user can add custom in Step 2
    BLD.step=2;
  } else if (s===2) {
    if (!BLD.boms.some(function(b){return (b.items||[]).length>0;})) {
      toast(' Add at least one component before continuing'); return;
    }
    BLD.step=3;
  } else {
    BLD.step=s+1;
  }
  go('build');
}

/* ═══════════════════════════════════════════════════════════
   updSum FIX
═══════════════════════════════════════════════════════════ */

function refreshPerBomPrices() { updSum(); }

/* Live totals refresh. Only changes TEXT / visibility of elements that already exist (no re-render), so typing
   in Freight / Other / Discount / BOM qty / markup never loses focus. All numbers come from computeTotals. */
function updSum() {
  var all = calcAllBoms();
  var T = all.totals;
  var R = function (n) { return '₹' + fmtm(n); };
  function setT(id, txt) { var e = document.getElementById(id); if (e && e.textContent !== txt) e.textContent = txt; }
  function show(id, on, disp) { var e = document.getElementById(id); if (e) e.style.display = on ? (disp || '') : 'none'; }

  /* Step 2 sidebar */
  setT('sc', R(T.cost));
  setT('ss', R(T.subtotal));
  setT('sg', T.gstEnabled ? R(T.gst) : 'not added');
  setT('sf', R(T.payable));
  setT('gst-c-lbl', gstLabel());

  /* Step 3 table */
  all.bomSummaries.forEach(function (bs, i) {
    setT('s3-bom-sell-' + i, R(bs.sell));
    setT('s3-bom-usell-' + i, R(bs.unitSell));
    setT('s3-bom-ucost-' + i, R(bs.unitCost));
  });
  setT('s3-sell-total', R(T.subtotal));
  show('s3r-fr', T.freight > 0); setT('s3r-fr-v', R(T.freight));
  show('s3r-oth', T.other > 0); setT('s3r-oth-v', R(T.other));
  show('s3r-disc', T.discount > 0);
  setT('s3r-disc-l', 'Discount' + (T.discountType === 'percent' ? ' (' + T.discountPct + '% of BOM subtotal)' : ' (amount)'));
  setT('s3r-disc-v', '−' + R(T.discount));
  setT('s3-disc', T.discount > 0 ? '−' + R(T.discount) : '—');

  /* Step 3 charges card */
  setT('s3-gst-lbl', gstLabel());
  setT('sg', T.gstEnabled ? R(T.gst) : 'not added');
  _gstRateNote();
  var di = document.getElementById('s3-discount');
  if (di) { var dOn = T.discount > 0; di.style.borderColor = dOn ? 'var(--R)' : ''; di.style.color = dOn ? 'var(--R)' : ''; di.style.fontWeight = dOn ? '700' : ''; }

  /* Step 3 summary panel */
  setT('s3-blended', R(round2(T.subtotal - T.cost)) + (T.cost > 0 ? ' (' + (Math.round((T.subtotal - T.cost) / T.cost * 1000) / 10) + '%)' : ''));
  setT('s3-sub', R(T.subtotal));
  show('s3p-fr', T.freight > 0, 'flex'); setT('s3p-fr-v', R(T.freight));
  show('s3p-oth', T.other > 0, 'flex'); setT('s3p-oth-v', R(T.other));
  show('s3p-disc', T.discount > 0, 'flex'); setT('s3p-disc-v', '−' + R(T.discount));
  setT('s3-sell', R(T.taxable));
  setT('sg2-l', T.gstEnabled ? '+ GST @ ' + T.gstRate + '%' : 'GST: not added');
  setT('sg2', T.gstEnabled ? R(T.gst) : '—');
  show('s3p-ro', T.roundOff !== 0, 'flex');
  setT('s3p-ro-v', (T.roundOff > 0 ? '+' : '−') + R(Math.abs(T.roundOff)));

  /* markup controls */
  setT('mg-val', BLD.margin + '%');
  var rng = document.getElementById('mg-rng'); if (rng && +rng.value !== +BLD.margin) rng.value = BLD.margin;

  /* Step 2 item rows (sell column) */
  all.bomSummaries.forEach(function (bs) {
    bs.rows.forEach(function (r) { setT('bsell' + r.id, R(r.sell)); });
  });
}

/* ═══════════════════════════════════════════════════════════
   onQty / onBrand / onNote FIXES (use activeBOM)
═══════════════════════════════════════════════════════════ */
var QTY_MAX = 1000000;     // largest quantity accepted for a row or a box count
function onQty(id,val){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  var qe=document.getElementById('bqt'+id);
  var raw=(val===null||val===undefined)?'':String(val).trim();
  if(raw===''||!isFinite(+raw)){ if(qe)qe.value=it.qty; toast('Enter a quantity (0 removes the row)','warning'); return; }
  var n=+raw;
  if(n<=0){                                     // 0 = "I do not want this row": ask, never silently turn it into 1
    if(confirm('Quantity 0: remove this row from the BOM?')){ delRow(id); autoSaveSchedule(); }
    else if(qe) qe.value=it.qty;
    return;
  }
  var clamped=false;
  if(n>QTY_MAX){ n=QTY_MAX; clamped=true; }
  bldSnapDebounced('Set qty');
  it.qty=normQty(it.pid,n);
  if(qe&&+qe.value!==it.qty)qe.value=it.qty;    // show the value that is really used
  if(clamped) toast('Maximum quantity is 1,000,000','warning');
  updSum();
  autoSaveSchedule();
}
function onBrand(id,bid){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  bldSnap('Set brand');
  it.bid=bid;it.cr=null;it.rate=gP(bid,it.pid);
  if(!it.rate){var _bo=gB(bid),_po=gPr(it.pid);toast('⚠ No price: '+(_bo?_bo.n:bid)+' x '+(_po?_po.n:it.pid));}
  var re=document.getElementById('brt'+id);if(re){re.value=it.rate;re.classList.remove('cr');}
  updSum();
  autoSaveSchedule();
}
function onNote(id,val){var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(it)it.note=val;}
function addRow(){
  // new rows start on the first product and the first active brand (never made-up ids)
  var _p0=DB.products[0], _b0=aB()[0];
  if(!_p0){toast('Add a product in Masters first','warning');return;}
  if(!_b0){toast('Add an active brand in Masters first','warning');return;}
  bldSnap('Add row');var _b=activeBOM();if(!_b.items)_b.items=[];_b.items.push({id:uid(),pid:_p0.id,bid:_b0.id,qty:1,cr:null,rate:gP(_b0.id,_p0.id),mr:null,note:''});go('build');}
function delRow(id){bldSnap('Delete row');var _b=activeBOM();_b.items=(_b.items||[]).filter(function(i){return i.id!==id;});go('build');}
function clearBom(){var _b=activeBOM();if(!(_b.items||[]).length||confirm('Clear all rows?')){_b.items=[];go('build');}}
function batchBrand(){var sel=document.getElementById('bb-b');if(!sel||!sel.value){toast('⚠ Select a brand');return;}bldSnap('Batch brand');var _bb=activeBOM(),_bid=sel.value;_bb.items.forEach(function(i){i.bid=_bid;i.cr=null;i.rate=gP(i.bid,i.pid);});go('build');_warnUnpriced(_bb,_bid);}
function loadTmpl(id){var t=gBom(id);if(!t)return;bldSnap('Load template');var _b=activeBOM();_b.tmplId=id;_b.name=t.n;_b.specs=t.specs||'';_b.items=t.items.map(itemFromTmpl);log('Loaded: '+t.n);}
function onRate(id,val){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  var re=document.getElementById('brt'+id);
  /* the box itself is read (the handler passes +value, which turns an empty box into 0): empty = back to the Price Matrix price (QA 1, Q1-8) */
  var raw=re?String(re.value).trim():((val===''||val===null||val===undefined)?'':String(val));
  if(raw===''||!isFinite(+raw)){
    resetRate(id);
    toast(effRate(it)>0?'Rate cleared: back to the Price Matrix price':'No Price Matrix price for this brand: the rate is 0',effRate(it)>0?'info':'warning');
    autoSaveSchedule();
    return;
  }
  val = Math.max(0, +raw);  // clamp: no negative rates
  bldSnapDebounced('Set rate');
  it.cr=val;
  if(re){ re.classList.add('cr'); if(+re.value!==val) re.value=val; }
  updSum();
  autoSaveSchedule();
}
/* back to the price matrix (today's price) */
function resetRate(id){var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;it.cr=null;it.rate=gP(it.bid,it.pid);var re=document.getElementById('brt'+id);if(re){re.value=effRate(it);re.classList.remove('cr');}updSum();}

/* ═══════════════════════════════════════════════════════════
   Estimate lifecycle: new / open / save, unsaved-changes check
═══════════════════════════════════════════════════════════ */
// "Unsaved changes" = the estimate differs from how it looked when it was started, opened or last saved.
var _bldBase = null;
function _bldSig() {
  if (!BLD || !BLD.boms) return '';
  try {
    return JSON.stringify([BLD.qno,BLD.date,BLD.title,BLD.customer,BLD.project,BLD.site,BLD.margin,BLD.freight,BLD.other,BLD.gst,BLD.discount,BLD.terms,BLD.delivery,BLD.validity,
      BLD.boms.map(function(b){return [b.name,b.tmplId,b.margin,b.qty,(b.items||[]).map(function(i){return [i.pid,i.bid,i.qty,i.cr,i.mr,i.note];})];})]);
  } catch (e) { return ''; }
}
function _bldMarkClean() { _bldBase = _bldSig(); }
function _bldDirty() { return !!(BLD && BLD.boms) && _bldSig() !== _bldBase; }
// true = go ahead (nothing to lose, or the user agreed to discard)
function _confirmDiscardBld(what) {
  if (!_bldDirty()) return true;
  if (!confirm('The current estimate has unsaved changes.\n\nDiscard them and ' + what + '?')) return false;
  autoSaveClear();                   // the autosaved draft belonged to the estimate that was just discarded
  return true;
}

// the empty estimate; _cid = the company it belongs to (saveQuote refuses to write it into another company)
function _freshBld() {
  var an = autoQno();
  return {
    step:1, qno:an, _autoQno:an, date:today(), title:'New Estimate',
    customer:'', project:'', site:'',
    boms:[], activeBom:0,
    margin: coMarkupDefault(), freight:0, other:0, gst:false,
    gstRate: coGstRate(),                 // frozen on the quote; changing the company setting later does not move it
    discount: Math.max(0, numOr(CO.defaultDisc, 0)), discType:'percent',
    terms:CO.termsDefault||'70% Advance + 30% Before Dispatch',
    delivery:CO.deliveryDefault||'7-8 Working Days',
    validity:CO.validityDefault||'30 Days',
    _cid: CURRENT_COMPANY_ID
  };
}
// Unsaved work goes to the draft slot of the company it belongs to (call BEFORE the company or user changes)
function _stashBuilder() {
  if (!_bldDirty()) return false;
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) return false;
  return autoSaveNow() === true;
}
// Empty builder for the company that is active NOW (no navigation, no question): after a company switch, login or logout
function _resetBuilder() {
  clearTimeout(_autoSaveT); _autoSaveDirty = false;
  undoReset();
  BLD = _freshBld();
  _bldMarkClean();
}

/* newQuote: returns false when the user keeps the current estimate. force===true skips the check. */
function newQuote(force){
  var wasDirty = _bldDirty();
  if (force !== true && !_confirmDiscardBld('start a new estimate')) return false;
  undoReset();
  if (wasDirty) autoSaveClear();     // the autosaved draft belonged to the estimate that was just discarded
  BLD = _freshBld();
  _bldMarkClean();
  go('build');
  return true;
}

/* editQ: open a saved quote in the builder (replaces the current estimate only after the unsaved-changes check) */
function editQ(id){
  var q=_byId(DB.quotes,id);if(!q)return;
  if (q.status==='void') { toast(q.qno+' is void and cannot be edited', 'warning'); return; }
  if (!_canEditQuote(q)) { toast(q.status!=='draft' ? 'Your role can edit draft quotes only' : 'You can edit only the draft quotes you created', 'warning'); return; }
  var lock = SalesUtils.quoteLock(q, DB.invoices);          // a live invoice locks the quote: void the invoice first, or Clone
  if (lock.locked) { _infoDialog(q.qno + ' is locked', esc(lock.message)); return; }
  if (!_confirmDiscardBld('open ' + q.qno)) return;
  undoReset();
  var qm=numOr(q.margin,coMarkupDefault());
  var boms=q.boms&&q.boms.length?JSON.parse(JSON.stringify(q.boms)):[Object.assign(newBomEntry(q.title),{items:JSON.parse(JSON.stringify(q.items||[])),margin:qm})];
  boms.forEach(function(b){ if(!b.qty||isNaN(+b.qty)||+b.qty<1)b.qty=1; if(!b.items)b.items=[]; });
  BLD={step:2,qno:q.qno,date:q.date,title:q.title,
    customer:q.customer||'',project:q.project||'',site:q.site||'',
    customerId:(q.customerId!=null&&q.customerId!=='')?q.customerId:undefined, customerName0:q.customer||'',   // link kept while the typed name is still the saved one
    boms:boms,activeBom:0,margin:qm,freight:Math.max(0,numOr(q.freight,0)),other:Math.max(0,numOr(q.other,0)),gst:!!q.gst,
    gstRate:(q.gstRate!==undefined&&q.gstRate!==null&&!isNaN(+q.gstRate))?+q.gstRate:18,   // quotes saved before this field always used 18
    discount:Math.max(0,numOr(q.discount,0)),discType:q.discType==='amount'?'amount':'percent',
    terms:q.terms||CO.termsDefault,delivery:q.delivery||CO.deliveryDefault,validity:q.validity||CO.validityDefault,
    _origId:q.id, _cid:CURRENT_COMPANY_ID};
  _bldMarkClean();
  go('build');
}

/* ═══════════════════════════════════════════════════════════
   saveQuote
   - matched by id only, never by number
   - a NEW quote whose number already exists asks before taking the next free number
   - an edit merges into the old record (notes, share data, createdAt, status survive) and stamps updatedAt
═══════════════════════════════════════════════════════════ */
// After a quote is saved: the counter of its prefix follows the number (a number typed far ahead does not raise it),
// and a changed quote number is copied to the invoices / purchase lists that carry it.
function _afterQuoteSaved(saved, old) {
  _ensureCounters();
  SalesUtils.noteQuoteSaved(DB.counters, DB.quotes, _quotePrefix(), saved.qno, saved.id, !!saved.qnoManual);   // a hand-typed number never raises the counter (QA 2, Q2-M3)
  if (old && String(old.qno) !== String(saved.qno)) {
    (DB.invoices||[]).forEach(function(i){ if (_eqId(i.qid, saved.id)) i.qno = saved.qno; });
    (DB.purchases||[]).forEach(function(p){ if (_eqId(p.qid, saved.id)) p.qno = saved.qno; });
    log('Quote number changed: ' + old.qno + ' → ' + saved.qno);
  }
}
function saveQuote(){
  if(!BLD.boms.some(function(b){return (b.items||[]).length>0;})){toast('BOM is empty — add at least one item', 'warning');return;}
  var zr=zeroRateItems(BLD.boms);
  if(zr.length&&!confirm('These items have a rate of ₹0 and will be quoted at ₹0:\n\n'+zr.slice(0,12).join('\n')+(zr.length>12?'\n… and '+(zr.length-12)+' more':'')+'\n\nSave anyway?'))return;
  if(!BLD.customer||!BLD.customer.trim()){
    toast('Tip: add customer name before sharing', 3000);
  }
  _ensureCounters();
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) { toast("This estimate belongs to another company. Switch back to save it, or start a new estimate.", 5000, "error"); return; }
  var old = BLD._origId ? _byId(DB.quotes, BLD._origId) : null;
  if (BLD._origId && !old) { delete BLD._origId; toast('The original quote no longer exists — saving as a new quote', 3500); }
  if (old && old.status === 'void') { toast(old.qno + ' is void and cannot be changed', 'warning'); return; }
  if (old && !_canEditQuote(old)) { toast('You can change only the draft quotes you created', 'warning'); return; }
  // guard (Sales-fix): an estimate opened in another company must never overwrite a quote here; a quote with a live invoice is locked
  if (old && SalesUtils.quoteLock(old, DB.invoices).locked) { toast(SalesUtils.quoteLock(old, DB.invoices).message, 5000, "error"); return; }

  // number: required, and not used by any other quote
  var qno = String(BLD.qno || '').trim();
  if (!qno) { toast('Enter a quote number', 'warning'); return; }
  var clash = SalesUtils.findQuoteNoClash(DB.quotes, qno, old ? old.id : undefined);
  if (clash) {
    if (old) { toast('Quote number ' + qno + ' is already used by another quote. Change the number and save again.', 4500, 'error'); return; }
    var nxt = autoQno();
    if (!confirm('Quote number ' + qno + ' already exists (' + (clash.customer || 'no customer') + ').\n\nSave this quote as ' + nxt + ' instead?')) return;
    qno = nxt; BLD.qno = nxt; BLD._autoQno = nxt;
    var _bq = document.getElementById('b-qno'); if (_bq) _bq.value = nxt;
  }

  // customer link: BLD.customerId survives while the typed name still is the customer's (or the saved quote's) name; a unique name match links; duplicates are never guessed
  var custId = SU.resolveQuoteCustomer(DB.customers, BLD.customer, BLD.customerId, BLD.customerName0);
  if (custId == null) delete BLD.customerId; else { BLD.customerId = custId; BLD.customerName0 = BLD.customer; }
  var now=_nowIso();
  /* freeze: every row keeps the resolved rate it was priced at (cr override stays) */
  var boms=JSON.parse(JSON.stringify(BLD.boms));
  boms.forEach(function(b){
    b.qty=Math.max(1,Math.round(+b.qty)||1);
    (b.items||[]).forEach(function(it){
      if(it.rate===null||it.rate===undefined||it.rate===''||isNaN(+it.rate)) it.rate=gP(it.bid,it.pid);
    });
  });
  var T=computeTotals(bomsForTotals(boms),totalsOpts(BLD));
  var q={
    qno:qno,title:BLD.title,customer:BLD.customer,
    project:BLD.project,site:BLD.site||'',date:BLD.date,
    boms:boms,
    items:JSON.parse(JSON.stringify((boms[0]&&boms[0].items)||[])),
    margin:BLD.margin,freight:T.freight,other:T.other,gst:T.gstEnabled,gstRate:T.gstRate,
    discount:numOr(BLD.discount,0),discType:T.discountType,
    terms:BLD.terms,delivery:BLD.delivery,validity:BLD.validity,
    cost:T.cost,sell:round2(T.subtotal+T.freight+T.other),discAmt:T.discount,gstAmt:T.gst,final:T.payable,
    totals:T,pricesAt:now,
    savedAt:now, updatedAt:now
  };
  if (custId != null) q.customerId = custId;
  /* was the number typed by hand? (new quote: differs from the number the generator offered; saved quote: changed by the user) */
  var manualNo = old ? (String(old.qno) === qno ? !!old.qnoManual : String(BLD._autoQno || '') !== qno) : String(BLD._autoQno || '') !== qno;
  var saved;
  if (old) {
    // keep everything the builder does not know about: notes, share data, createdAt, status, wonAt, note ...
    saved = Object.assign({}, old, q, { id: old.id });
    DB.quotes[DB.quotes.indexOf(old)] = saved;
    if (custId == null) delete saved.customerId;
  } else {
    saved = Object.assign({ id: uid(), status: 'draft', createdAt: now, createdBy: (CURRENT_USER && CURRENT_USER.id) || '', note: CO.noteDefault || '' }, q);
    DB.quotes.unshift(saved);
    if (custId != null) saved.customerId = custId;
  }
  if (manualNo) saved.qnoManual = true; else delete saved.qnoManual;
  if (old && SalesUtils.quoteChangedForPO(old, saved)) {      // its purchase lists were made from the old content: flag them (QA 2, Q2-L12)
    (DB.purchases || []).forEach(function(po){ if (_eqId(po.qid, saved.id) && !po.void) { po.quoteChanged = true; po.quoteChangedAt = now; } });
  }
  _afterQuoteSaved(saved, old);      // quote counter (per prefix) + number change copied to its invoice / purchase list

  // an existing invoice follows the quote total until money has been received
  var _li = _invFor(saved);
  if (_li && invoiceAmountFor(saved) !== _li.amount) {
    if (SalesUtils.invoicePaid(_li) > 0) toast('Invoice ' + _li.no + ' keeps its amount (payments already recorded)', 4500, 'warning');
    else { _li.amount = invoiceAmountFor(saved); _li.totals = JSON.parse(JSON.stringify(T)); _li.boms = JSON.parse(JSON.stringify(boms)); _li.quoteSavedAt = saved.savedAt || ''; _syncInv(_li); log('Invoice '+_li.no+' synced ₹'+fmtm(_li.amount)); }
  }
  try {
    persistDB();
    autoSaveClear();
    BLD._origId = saved.id;          // later saves of this estimate update this quote
    _bldMarkClean();
    _updateCounts();
    log('Quote saved: '+saved.qno+' — ₹'+fmtm(invoiceAmountFor(saved)));
    toast(saved.qno+' saved — ₹'+fmtm(invoiceAmountFor(saved)||0));
    go('quotes');
  } catch(e) {
    console.error('saveQuote failed:', e);
    toast('Save failed: '+e.message, 5000, 'error');
  }
}

/* ═══════════════════════════════════════════════════════════
   PRINT  (quote + invoice share one price table)
   Customer documents show SELL prices only: never cost, never markup.
═══════════════════════════════════════════════════════════ */
/* Plain copy of a quote for printing: the wizard (BLD) or a saved quote. Never touches the global BLD. */
function quoteView(src, opts){
  src = src || BLD;
  var boms = JSON.parse(JSON.stringify((src.boms && src.boms.length) ? src.boms :
    [Object.assign(newBomEntry(src.title||'BOM'), {items: src.items||[], margin: src.margin})]));
  boms.forEach(function(b){ if(!b.items) b.items=[]; if(!b.qty||isNaN(+b.qty)||+b.qty<1) b.qty=1; });
  var o = totalsOpts(src);
  var T = (opts && opts.useStored && src.totals) ? JSON.parse(JSON.stringify(src.totals)) : computeTotals(bomsForTotals(boms), o);
  return {id:src.id, qno:src.qno, date:src.date, title:src.title, customer:src.customer, project:src.project, site:src.site,
    terms:src.terms, delivery:src.delivery, validity:src.validity, boms:boms, totals:T, opts:o,
    stored: !!(opts && opts.useStored && src.totals)};
}
var _printCtx = null;

/* The price table: BOM rows add up to Sub-Total, then freight, other, discount, taxable, GST, round off, NET PAYABLE. */
function priceTableHtml(boms, T){
  var td='padding:10px 14px;border-right:1px solid #e8e0d8;';
  var rows='', sNo=0;
  boms.forEach(function(b, i){
    var L=T.lines[i]; if(!L) return;
    if(!L.amount && !(b.items||[]).length) return;
    sNo++;
    rows+='<tr style="border-bottom:1px solid #ede8e0">'+
      '<td style="padding:10px 12px;color:#888;font-size:11px;text-align:center;border-right:1px solid #e8e0d8;width:38px;vertical-align:middle">'+sNo+'</td>'+
      '<td style="'+td+'line-height:1.45">'+
        '<div style="font-weight:700;font-size:13.5px;color:#1c1810">'+esc(b.name)+'</div>'+
        (b.specs?'<div style="font-size:11px;color:#9a8a78;margin-top:2px">'+esc(b.specs)+'</div>':'')+
        '<div style="font-size:11px;color:#bbb;margin-top:3px">'+(b.items||[]).length+' components</div>'+
      '</td>'+
      '<td style="'+td+'text-align:center;font-weight:600;font-size:13px;color:#1c1810;width:52px">'+Safe.num(L.qty,1)+'</td>'+
      '<td style="'+td+'text-align:right;font-family:monospace;font-size:13px;color:#3e3a30;width:110px">₹'+fmtm(L.unitSell)+'</td>'+
      '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:13.5px;font-weight:700;color:#1c1810;width:120px">₹'+fmtm(L.amount)+'</td>'+
    '</tr>';
  });
  // label and val are plain text (our words + formatted numbers), style / lblStyle are our own constant CSS
  function sum(label, val, style, lblStyle){
    return '<tr class="tot" style="border-bottom:1px solid #ede8e0;'+Safe.raw(style||'')+'">'+
      '<td colspan="4" style="padding:9px 14px;text-align:right;font-size:13px;'+Safe.raw(lblStyle||'color:#5a4a30')+'">'+esc(label)+'</td>'+
      '<td style="padding:9px 14px;text-align:right;font-family:monospace;font-size:13px;'+Safe.raw(lblStyle||'color:#5a4a30')+'">'+esc(val)+'</td>'+
    '</tr>';
  }
  var adj = T.freight>0||T.other>0||T.discount>0;
  rows+=sum('Sub-Total','₹'+fmtm(T.subtotal),'background:#f0fdf4;border-top:2px solid #c8e8d8;','color:#1a7040;font-weight:700');
  if(T.freight>0) rows+=sum('Freight Charges','₹'+fmtm(T.freight));
  if(T.other>0) rows+=sum('Other Charges','₹'+fmtm(T.other));
  if(T.discount>0) rows+=sum('Discount'+(T.discountType==='percent'?' ('+Safe.num(T.discountPct,0)+'% of Sub-Total)':''),'− ₹'+fmtm(T.discount),'background:#fff9f0;','color:#a04000');
  if(T.gstEnabled||adj) rows+=sum(T.gstEnabled?'Taxable Amount (Excl. GST)':'Total (Excl. GST)','₹'+fmtm(T.taxable),'','color:#1c1810;font-weight:700');
  if(T.gstEnabled) rows+=sum('GST @ '+Safe.num(T.gstRate,0)+'%','₹'+fmtm(T.gst));
  if(T.roundOff!==0) rows+=sum('Round off',(T.roundOff>0?'+':'−')+' ₹'+fmtm(Math.abs(T.roundOff)));
  rows+='<tr class="net" style="background:#c8700a">'+
    '<td colspan="4" style="padding:14px 18px;text-align:right;color:#fff;font-size:15px;font-weight:800;letter-spacing:.04em">NET PAYABLE'+(T.gstEnabled?'':' (Excl. GST)')+'</td>'+
    '<td style="padding:14px 18px;text-align:right;font-family:monospace;font-size:22px;font-weight:900;color:#fff;white-space:nowrap">₹'+fmtm(T.payable)+'</td>'+
  '</tr>';
  return '<div class="sec-body"><table><thead><tr>'+
    '<th class="c" style="width:38px">#</th><th>Product / Box Description</th>'+
    '<th class="c" style="width:56px">Qty</th><th class="r" style="width:110px">Unit Rate ₹</th><th class="r" style="width:120px">Amount ₹</th>'+
  '</tr></thead><tbody>'+rows+'</tbody></table></div>';
}

/* Component detail with SELL rates only. Amount = sell rate x qty for ONE box; the BOM row above multiplies by box qty. */
function detailHtml(boms, T, title){
  var out='<div class="sec-hdr" style="margin-top:0">'+esc(title||'Bill of Materials — Component Detail')+'</div>';
  boms.forEach(function(b, bi){
    var L=T.lines[bi]; if(!L||!(b.items||[]).length) return;
    out+='<div style="font-size:11.5px;font-weight:800;color:#7c3e04;padding:8px 14px;background:#f5ede0;border:1.5px solid #e8d0b0;border-bottom:none;margin-top:12px">'+
      (bi+1)+'. '+esc(b.name)+(b.specs?' &middot; '+esc(b.specs):'')+' ('+b.items.length+' components, per box)</div>'+
      '<div class="sec-body"><table><thead><tr>'+
        '<th class="c" style="width:30px">#</th><th>Component / Specification</th><th style="width:90px">Brand</th>'+
        '<th class="c" style="width:48px">Qty</th><th class="r" style="width:96px">Rate ₹</th><th class="r" style="width:104px">Amount ₹</th>'+
      '</tr></thead><tbody>';
    b.items.forEach(function(it, ii){
      var p=gPr(it.pid), br=gB(it.bid), li=L.items[ii];
      out+='<tr style="border-bottom:1px solid #ede8e0">'+
        '<td style="color:#bbb;font-size:10.5px;text-align:center">'+(ii+1)+'</td>'+
        '<td><b style="font-size:12.5px">'+(p?esc(p.n):esc(it.pid))+'</b>'+(p&&p.spec?'<br><span style="font-size:10.5px;color:#9a8a78">'+esc(p.spec)+'</span>':'')+'</td>'+
        '<td style="font-size:12px;color:#5a4a30">'+(br?esc(br.n):'&mdash;')+'</td>'+
        '<td style="text-align:center;font-weight:700">'+esc(String(li.qty))+'</td>'+
        '<td style="text-align:right;font-family:monospace;font-size:12px">₹'+fmtm(li.unitSell)+'</td>'+
        '<td style="text-align:right;font-family:monospace;font-size:12px;font-weight:700;color:#1a7040">₹'+fmtm(li.amount)+'</td>'+
      '</tr>';
    });
    out+='<tr style="background:#faf7f2"><td colspan="5" style="text-align:right;font-weight:700;padding:7px 12px">Price per box'+(L.qty>1?' (× '+Safe.num(L.qty,1)+' = ₹'+fmtm(L.amount)+')':'')+'</td>'+
      '<td style="text-align:right;font-family:monospace;font-weight:800;padding:7px 12px">₹'+fmtm(L.unitSell)+'</td></tr>'+
      '</tbody></table></div>';
  });
  return out+'<div style="height:20px"></div>';
}

/* BOM Print Selector.  view = a quoteView(); with no argument the wizard's current draft is printed. */
function printWithBOMSelector(view) {
  view = view || quoteView(BLD);
  var n = view.boms.length;
  if (n === 0) { toast('⚠ No BOM data to print'); return; }
  var zr = zeroRateItems(view.boms);
  if (zr.length && !confirm('These items have a rate of ₹0 and will print as ₹0:\n\n' + zr.slice(0, 12).join('\n') + (zr.length > 12 ? '\n… and ' + (zr.length - 12) + ' more' : '') + '\n\nContinue to print?')) return;
  _printCtx = view;
  var T = view.totals;

  var bomRows = view.boms.map(function(b, i) {
    var L = T.lines[i];
    var qtyTxt  = L.qty > 1 ? ' \xd7' + Safe.num(L.qty, 1) : '';
    return '<label style="display:flex;align-items:center;gap:10px;padding:10px 14px;' +
      'background:var(--s1);border:1.5px solid var(--bdr);border-radius:8px;cursor:pointer;transition:.12s"' +
      ' onmouseover="this.style.background=\'var(--Alt)\';this.style.borderColor=\'var(--A)\'"' +
      ' onmouseout="this.style.background=\'var(--s1)\';this.style.borderColor=\'var(--bdr)\'">' +
      '<input type="checkbox" id="psel-' + i + '" checked' +
      ' style="width:15px;height:15px;accent-color:var(--A);cursor:pointer;flex-shrink:0">' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-weight:700;font-size:13px;color:var(--t0)">' + esc(b.name) + esc(qtyTxt) + '</div>' +
        '<div style="font-size:11.5px;color:var(--t2);margin-top:1px">' + (b.items||[]).length + ' components' +
          (b.specs ? ' \xb7 ' + esc(b.specs) : '') + '</div>' +
      '</div>' +
      '<span style="font-family:monospace;font-weight:800;font-size:13px;color:var(--T);flex-shrink:0">₹' + fmtm(L.amount) + '</span>' +
    '</label>';
  }).join('');

  var body =
    '<div style="margin-bottom:18px">' +
      '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:var(--t3);margin-bottom:8px">Step 1 — Select BOMs to Include</div>' +
      '<div style="display:flex;flex-direction:column;gap:7px">' + bomRows + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
        '<button class="sm bG" onclick="pSelAll(true)">✓ All</button>' +
        '<button class="sm bG" onclick="pSelAll(false)">None</button>' +
      '</div>' +
      '<div class="tx-xs tx-m" style="margin-top:8px">Printing the saved quote ' + esc(view.qno) + ' — NET PAYABLE ₹' + fmtm(T.payable) + ' when every BOM is selected.</div>' +
    '</div>' +
    '<div style="height:1px;background:var(--bdr);margin-bottom:16px"></div>' +
    '<div>' +
      '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:var(--t3);margin-bottom:10px">Step 2 — Print Content</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px">' +
        '<label style="display:flex;align-items:flex-start;gap:12px;padding:13px 14px;background:var(--Alt);border:2px solid var(--A);border-radius:9px;cursor:pointer">' +
          '<input type="radio" name="pmode" value="summary" checked style="width:16px;height:16px;accent-color:var(--A);margin-top:1px;flex-shrink:0">' +
          '<div>' +
            '<div style="font-weight:800;font-size:13px;color:var(--t0)">Summary Only (Recommended)</div>' +
            '<div style="font-size:12px;color:var(--t2);margin-top:3px;line-height:1.5">' +
              'Quotation with BOM name, qty, unit rate and amount, then freight, discount, GST, round-off and NET PAYABLE.' +
            '</div>' +
          '</div>' +
        '</label>' +
        '<label style="display:flex;align-items:flex-start;gap:12px;padding:13px 14px;background:var(--s1);border:1.5px solid var(--bdr);border-radius:9px;cursor:pointer">' +
          '<input type="radio" name="pmode" value="detail" style="width:16px;height:16px;accent-color:var(--A);margin-top:1px;flex-shrink:0">' +
          '<div>' +
            '<div style="font-weight:800;font-size:13px;color:var(--t0)">Summary + BOM Component Detail</div>' +
            '<div style="font-size:12px;color:var(--t2);margin-top:3px;line-height:1.5">' +
              'Also lists every component with brand, qty and selling rate. Cost price and markup are never printed.' +
            '</div>' +
          '</div>' +
        '</label>' +
      '</div>' +
    '</div>';

  openMo('🖼 Print Quotation Options', body, null);

  setTimeout(function() {
    var mb = document.querySelector('.mo-bx');
    if (mb) mb.style.maxWidth = '520px';
    var mf = document.getElementById('mo-f');
    if (mf) mf.innerHTML =
      '<button class="sm" onclick="closeMo()">Cancel</button>' +
      '<button class="bA" style="gap:7px" id="mo-print-btn" data-n="' + Safe.num(n, 0) + '" onclick="_doPrint(+this.dataset.n)">' +
        ' Print / Save PDF' +
      '</button>';
    var radios = document.querySelectorAll('[name="pmode"]');
    radios.forEach(function(r) {
      r.addEventListener('change', function() {
        radios.forEach(function(r2) {
          r2.closest('label').style.borderColor = r2.checked ? 'var(--A)' : 'var(--bdr)';
          r2.closest('label').style.background   = r2.checked ? 'var(--Alt)' : 'var(--s1)';
        });
      });
    });
  }, 30);
}

function pSelAll(state) {
  var i = 0, cb;
  while ((cb = document.getElementById('psel-' + i))) { cb.checked = state; i++; }
}

function _doPrint(n) {
  // Read ALL state BEFORE closing modal (DOM is destroyed on close)
  var sel = [], i, cb;
  for (i = 0; i < n; i++) {
    cb = document.getElementById('psel-' + i);
    if (cb && cb.checked) sel.push(i);
  }
  if (!sel.length) { toast(' Please select at least one BOM to print'); return; }
  var modeEl = document.querySelector('[name="pmode"]:checked');
  var detail = !!(modeEl && modeEl.value === 'detail');
  var view = _printCtx;
  closeMo();
  setTimeout(function() { printQuote(sel, detail, view); }, 60);
}

/* One font stack for every printed document (quote, invoice, purchase order) */
var PRINT_FONT = '"Segoe UI",Arial,Helvetica,sans-serif';
/* Page-break rules shared by every printed document (QA 4, Q4-13): rows, totals, terms, signature and the meta box are never cut
   in half, the table header repeats on every page, a heading never sits alone at the bottom of a page, the totals rows stay together. */
function printBreakCss() {
  return 'tr,.terms,.foot,.sig,.meta,.mc,.doc-block,.tot,.net{break-inside:avoid;page-break-inside:avoid}' +
    'thead{display:table-header-group}tfoot{display:table-footer-group}' +
    '.sec-hdr{break-after:avoid;page-break-after:avoid}' +
    'tr.tot{break-after:avoid;page-break-after:avoid}' +
    '@page{size:A4;margin:10mm}';
}
/* Shared CSS + company header for quote and invoice prints */
function printCss(){
  return '*{box-sizing:border-box;margin:0;padding:0}' +
    'body{font-family:' + PRINT_FONT + ';font-size:12px;color:#1c1810;background:#fff}' +
    '.pg{max-width:900px;margin:0 auto;padding:32px 38px 40px}' +
    '.hdr{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:3px solid #c8700a;margin-bottom:20px}' +
    '.co-name{font-size:24px;font-weight:900;color:#c8700a;letter-spacing:-.02em;line-height:1}' +
    '.co-info{font-size:11px;color:#9a8a78;margin-top:5px;line-height:1.65}' +
    '.doc-block{text-align:right}' +
    '.doc-ttl{font-size:20px;font-weight:800;letter-spacing:.1em;color:#2d2a24}' +
    '.doc-no{font-size:15px;font-weight:700;color:#c8700a;margin-top:5px}' +
    '.doc-meta{font-size:11px;color:#9a8a78;margin-top:3px}' +
    '.meta{display:grid;grid-template-columns:1fr 1fr;border:1.5px solid #d8d0c4;border-radius:7px;overflow:hidden;margin-bottom:24px}' +
    '.mc{padding:10px 15px}' +
    '.mc:nth-child(1),.mc:nth-child(4){background:#faf7f2}' +
    '.mc:nth-child(2),.mc:nth-child(3){background:#fff}' +
    '.mc:nth-child(2),.mc:nth-child(4){border-left:1.5px solid #d8d0c4}' +
    '.mc:nth-child(3),.mc:nth-child(4){border-top:1.5px solid #d8d0c4}' +
    '.mc-lbl{font-size:9.5px;font-weight:800;color:#9a8a78;text-transform:uppercase;letter-spacing:.07em;margin-bottom:4px}' +
    '.mc-val{font-size:13px;font-weight:600}' +
    '.sec-hdr{font-size:11px;font-weight:800;color:#7a4a20;text-transform:uppercase;letter-spacing:.08em;padding:9px 14px;background:#f5ede0;border-radius:7px 7px 0 0;border:1.5px solid #e8d0b0;border-bottom:none;margin-top:26px}' +
    '.sec-body{border:1.5px solid #e8d0b0;border-radius:0 0 7px 7px;overflow:hidden}' +
    'table{width:100%;border-collapse:collapse}' +
    'thead th{padding:9px 12px;background:#f0ede6;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#8a7060;border-bottom:2px solid #d8d0c4;text-align:left}' +
    'thead th.r{text-align:right}thead th.c{text-align:center}' +
    '.sec-body tbody td{padding:6px 12px}' +
    '.sec-body td:last-child,.sec-body th:last-child{padding-right:16px}' +                 /* the Amount column never touches the right border */
    '.co-mark{display:inline-block;width:42px;height:42px;line-height:42px;text-align:center;border-radius:8px;background:#c8700a;color:#fff;font-size:17px;font-weight:800;letter-spacing:.02em;margin-right:10px;vertical-align:middle}' +
    'tbody tr:nth-child(even):not([style*="background"]){background:#fdfaf6}' +
    '.terms{margin-top:22px;padding:13px 18px;background:#faf7f2;border:1.5px solid #d8d0c4;border-radius:7px;font-size:12px;line-height:1.9;color:#3e3a30}' +
    '.terms b{color:#1c1810;min-width:110px;display:inline-block}' +
    '.foot{margin-top:20px;padding-top:16px;border-top:1.5px solid #d8d0c4;display:flex;justify-content:space-between;align-items:flex-end;font-size:11px;color:#9a8a78}' +
    '.sig{border:1.5px dashed #c8c0b0;border-radius:7px;padding:22px 28px;text-align:center;min-width:180px}' +
    '.sig-ln{border-top:1px solid #d8c8b0;margin-top:36px;padding-top:6px;font-size:11px}' +
    '.pbt{text-align:center;margin-top:22px}' +
    printBreakCss() +
    '@media print{.pbt{display:none}.pg{padding:16px 20px}}';
}
function printCoHeader(){
  var logoHtml = _logoImg('print');       // png / jpeg / webp data URL only (SafeUI.logoSrc), alt text escaped
  var nameBlock =
    '<div class="co-name">' + (logoHtml ? '' : '<span class="co-mark">' + esc(SafeUI.initials(CO.name || 'MY SOLAR')) + '</span>') + esc(CO.name || 'MY SOLAR') + '</div>' +
    '<div class="co-info">' +
      esc(CO.tagline || 'Solar Products & Solutions') + '<br>' +
      esc(CO.address || '') +
      (CO.city && CO.city !== CO.address ? ' · ' + esc(CO.city) : '') + '<br>' +
      esc(CO.phone || '') +
      (CO.website ? ' &nbsp;&middot;&nbsp; ' + esc(CO.website) : '') +
      (CO.gstin ? '<br>GSTIN: ' + esc(CO.gstin) : '') +
      (CO.upi ? '<br>UPI: ' + esc(CO.upi) : '') +
    '</div>';
  if (CO.logoPos === 'center')
    return '<div class="hdr" style="flex-direction:column;align-items:center;text-align:center">' +
      (logoHtml ? '<div style="margin-bottom:10px">' + logoHtml + '</div>' : '') + nameBlock + '</div>';
  if (CO.logoPos === 'right') return '<div class="hdr">' + nameBlock + '<div>' + logoHtml + '</div></div>';
  return '<div class="hdr"><div style="display:flex;align-items:center;gap:16px">' +
    (logoHtml ? '<div style="flex-shrink:0">' + logoHtml + '</div>' : '') + '<div>' + nameBlock + '</div></div></div>';
}
function printFooter(){
  return '<div class="foot">' +
      '<div>' +
        '<div style="font-weight:700;font-size:12.5px;color:#3e3a30;margin-bottom:4px">' + esc(CO.name || 'MY SOLAR') + '</div>' +
        esc(CO.address || '') + '<br>' + esc(CO.phone || '') +
        (CO.gstin ? '<br>GSTIN: ' + esc(CO.gstin) : '') + '<br>' +
        (CO.bank ? esc(CO.bank) + (CO.ifsc ? ' &nbsp;|&nbsp; IFSC: ' + esc(CO.ifsc) : '') : '') +
      '</div>' +
      '<div class="sig">Authorised Signatory<div class="sig-ln">' + esc(CO.name || 'MY SOLAR') + '</div></div>' +
    '</div>' +
    '<div class="pbt">' +
      '<button onclick="window.print()" style="padding:11px 32px;background:#c8700a;color:#fff;border:none;cursor:pointer;border-radius:7px;font-size:14px;font-weight:700;font-family:inherit">🖨 Print / Save as PDF</button>' +
      '&nbsp;&nbsp;' +
      '<button onclick="window.close()" style="padding:11px 20px;background:#f5ede0;color:#7a4a20;border:1.5px solid #e8d0b0;cursor:pointer;border-radius:7px;font-size:14px;font-family:inherit">Close</button>' +
    '</div>';
}

/* The ONE place a print popup is opened and written (CEO decision 2026-10-14: document.write stays for now).
   Every value in `body` was escaped by its builder (esc / Safe.*), `title` is escaped by SafeUI.printDoc, `css` is our
   constant stylesheet, and the only script in the page is the constant window.print() / window.close() button handlers.
   Returns false when the browser blocked the popup. */
function _openPrintWindow(title, css, body, blockedMsg) {
  var W = window.open('', '_blank');
  if (!W || W.closed) { toast(blockedMsg || '⚠ Popup blocked — allow popups in browser address bar and retry'); return false; }
  W.document.write(SafeUI.printDoc({title: title, css: css, body: body}));   // REVIEW-accepted: see the comment above
  W.document.close();
  return true;
}

/* Print a quote. view = quoteView() of the wizard draft or of a SAVED quote (explicit - the global BLD is never swapped). */
function printQuote(selectedIndices, includeBOMDetail, view){
  view = view || quoteView(BLD);
  var boms = view.boms, T = view.totals, partialNote = '';
  if (!boms || !boms.length) { toast('⚠ No BOM data to print'); return; }
  if (selectedIndices && selectedIndices.length && selectedIndices.length < boms.length) {
    partialNote = SalesUtils.partialLabel(selectedIndices, boms.length);   // "Partial quotation: BOM 1 and 3 of 3": freight, discount and GST are those of the whole quote
    boms = boms.filter(function(_, i){ return selectedIndices.indexOf(i) >= 0; });
    if (!boms.length) { toast('⚠ No BOMs selected'); return; }
    T = computeTotals(bomsForTotals(boms), view.opts);   // partial print: totals of the chosen BOMs only
  }

  var detailSection = includeBOMDetail ? detailHtml(boms, T) : '';
  var body =
    '<div class="pg">' +
    printCoHeader() +
    '<div style="display:flex;justify-content:flex-end;align-items:flex-start;margin-bottom:20px">' +
      '<div class="doc-block">' +
        '<div class="doc-ttl">QUOTATION</div>' +
        '<div class="doc-no">' + esc(view.qno) + '</div>' +
        '<div class="doc-meta">Date: ' + esc(view.date) + '</div>' +
        '<div class="doc-meta">Valid: ' + esc(view.validity) + '</div>' +
        (partialNote ? '<div class="doc-meta" style="font-weight:700;color:#7a4a20">' + esc(partialNote) + '</div>' : '') +
      '</div>' +
    '</div>' +
    '<div class="meta">' +
      '<div class="mc"><div class="mc-lbl">Customer / Firm</div><div class="mc-val">' + esc(view.customer || '—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Project Name</div><div class="mc-val">' + esc(view.project || '—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Site / Location</div><div class="mc-val">' + esc(view.site || '—') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Reference No.</div><div class="mc-val">' + esc(view.qno) + ' &nbsp;&middot;&nbsp; ' + esc(view.date) + '</div></div>' +
    '</div>' +
    detailSection +
    '<div class="sec-hdr"' + (includeBOMDetail ? '' : ' style="margin-top:0"') + '>Price Summary &nbsp;/&nbsp; Quotation</div>' +
    priceTableHtml(boms, T) +
    '<div class="terms">' +
      '<b>Payment Terms:</b> ' + esc(view.terms) + '<br>' +
      '<b>Delivery:</b> ' + esc(view.delivery) + '<br>' +
      '<b>Validity:</b> ' + esc(view.validity) + '<br>' +
      '<b>Note:</b> ' + esc(CO.noteDefault || 'All prices in INR. GST as applicable per prevailing government norms.') +
    '</div>' +
    printFooter() +
    '</div>';
  _openPrintWindow('Quotation – ' + (view.qno == null ? '' : view.qno), printCss(), body);
}

/* Print a SAVED quote from the list: uses the stored snapshot, not the wizard and not today's prices. */
function printQ(id){
  var q=DB.quotes.find(function(q){return String(q.id)===String(id);});if(!q)return;
  printWithBOMSelector(quoteView(q,{useStored:true}));
}
function onProd(sel, id) {
  var _bom = activeBOM();
  if (!_bom) return;
  var it = (_bom.items||[]).find(function(i){ return i.id===id; });
  if (!it) return;
  var pid = sel.value;
  bldSnap('Set product');
  it.pid = pid; it.cr = null;
  var bf = aB().filter(function(b){ return DB.prices[b.id+'_'+pid] !== undefined; });
  if (bf.length) it.bid = bf[0].id;
  it.rate = gP(it.bid, pid);
  it.qty = normQty(pid, it.qty);
  var bs = document.getElementById('bbr'+id);
  if (bs) {
    var pB = aB().filter(function(b){ return DB.prices[b.id+'_'+pid]!==undefined; });
    var oB = aB().filter(function(b){ return DB.prices[b.id+'_'+pid]===undefined; });
    bs.innerHTML = (pB.length ? '<optgroup label="✓ Has Price">' +
      pB.map(function(b){ return '<option value="'+esc(b.id)+'"'+(b.id===it.bid?' selected':'')+'>'+esc(b.n)+' ₹'+fmt(DB.prices[b.id+'_'+pid])+'</option>'; }).join('') +
      '</optgroup>' : '') +
      (oB.length ? '<optgroup label="No Price">' +
      oB.map(function(b){ return '<option value="'+esc(b.id)+'"'+(b.id===it.bid?' selected':'')+' style="color:var(--t3)">'+esc(b.n)+'</option>'; }).join('') +
      '</optgroup>' : '');
    bs.value = it.bid;
  }
  var re2 = document.getElementById('brt'+id);
  if (re2) { re2.value = effRate(it); re2.classList.remove('cr'); }
  var qe2 = document.getElementById('bqt'+id);
  if (qe2) { qe2.value = it.qty; qe2.step = qtyStep(pid); }
  updSum();
}


// Add product_cats to DB if missing
var DEFAULT_PRODUCT_CATS = ['Enclosure','DC Protection','AC Protection','AC Control','Wiring','Cable','Glands & Lugs','Structural','Indicators','Others'];
if (!DB.product_cats) DB.product_cats = DEFAULT_PRODUCT_CATS.slice();



/* ─────────────────────────────────────────────────────────────
   GLOBAL SEARCH ENGINE
───────────────────────────────────────────────────────────── */
var _gsQ = '', _gsActive = -1, _gsResults = [], _gsFilter = 'all', _gsDebounce = null;
var _gsFilters = [
  {k:'all',     label:'All',       icon:'&#x1F50E;'},
  {k:'quotes',  label:'Quotes',    icon:'&#x1F4CB;'},
  {k:'invoices', label:'Invoices',  icon:'&#x1F9FE;'},
  {k:'boms',    label:'Templates', icon:'&#x1F4D0;'},
  {k:'products',label:'Products',  icon:'&#x1F5C2;&#xFE0F;'},
  {k:'brands',  label:'Brands',    icon:'&#x1F3F7;&#xFE0F;'},
  {k:'price',     label:'Prices',    icon:'&#x1F4B0;'},
  {k:'customers', label:'Contacts',  icon:'&#x1F464;'},
];

function gSearchInput(val) {
  _gsQ = val.trim();
  _gsActive = -1;
  clearTimeout(_gsDebounce);
  _gsDebounce = setTimeout(function(){ gSearchRender(); }, 120);
}

function gSearchFocus() {
  if (_gsQ.length > 0) gSearchRender();
}

function gSearchKey(e) {
  if (e.key==='Escape') {
    e.stopPropagation();                         // first Esc clears the text, second Esc closes the panel
    if (_gsQ) gSearchClear(); else closeOdooSearch();
    return;
  }
  if (e.key==='Enter'){e.preventDefault();var _n=document.querySelectorAll('.gs-item');if(_gsActive<0&&_n.length)_gsActive=0;if(_gsActive>=0)gSearchGo(_gsActive);return;}
  var items=document.querySelectorAll('.gs-item'); if(!items.length)return;
  if(e.key==='ArrowDown'){e.preventDefault();_gsActive=Math.min(_gsActive+1,items.length-1);gSearchHighlight(items);}
  else if(e.key==='ArrowUp'){e.preventDefault();_gsActive=Math.max(_gsActive-1,0);gSearchHighlight(items);}
}

function gSearchHighlight(items) {
  items.forEach(function(el, i) { el.classList.toggle('gs-active', i === _gsActive); });
  if (items[_gsActive]) items[_gsActive].scrollIntoView({block:'nearest'});
}

function gSearchClear() {
  _gsQ = ''; _gsActive = -1; _gsResults = [];
  var inp = document.getElementById('osearchInput');
  if (inp) { inp.value = ''; inp.focus(); }
  var panel = document.getElementById('osearchResults');
  if (panel) panel.innerHTML = '';
  var bar = document.getElementById('osearch-filters');
  if (bar) bar.innerHTML = '';
}

/* Which search chips / result kinds a role gets: no Invoices without the Invoices page, no Prices (they are cost) without view_cost + edit_masters,
   no Products / Brands without Masters (their results open Masters). QA 2, Q2-H2 / Q2-L5 */
function _gsAllowed(k) {
  if (k === 'invoices') return _pageAllowed('invoices');
  if (k === 'price') return _userCan('view_cost') && _userCan('edit_masters');
  if (k === 'products' || k === 'brands') return _pageAllowed('masters');
  return true;
}
function gSearchSetFilter(f) {
  _gsFilter = _gsAllowed(f) ? f : 'all'; _gsActive = -1;
  gSearchRender();
}

// ── SEARCH ENGINE ──────────────────────────────────────────────
function gSearch(q, filter) {
  if (!_gsAllowed(filter)) return [];            // a chip the role does not have returns nothing, even when forced
  var lq = q.toLowerCase();
  var results = [];

  // ── Parse conditional operators ──
  // Supports: status:won  markup:>20 (margin:> still works)  cost:<5000  cat:DCDB  date:2025
  var conditions = {};
  var cleanQ = lq.replace(/(\w+):([^\s]+)/g, function(_, key, val) {
    conditions[key] = val; return '';
  }).trim();

  var _cost = _canViewCost();
  function matchCond(obj) {
    for (var k in conditions) {
      var cv = conditions[k];
      if (!_cost && (k === 'margin' || k === 'mgn' || k === 'markup' || k === 'cost' || k === 'sell')) continue;   // cost-based filters are for admin / manager only
      if (k === 'status') {      // status: belongs to quotes and invoices only; an invoice can also be "overdue" (worked out from its due date)
        var sts = obj.statuses || (obj.status ? [obj.status] : null);
        if (!sts || !sts.some(function(st) { return String(st).toLowerCase().startsWith(cv); })) return false;
      }
      if (k === 'cat' && obj.cat && !obj.cat.toLowerCase().includes(cv)) return false;
      if ((k === 'margin' || k === 'mgn' || k === 'markup') && obj.margin !== undefined && obj.margin !== null) {
        var num = parseFloat(cv.replace(/[<>]/g,''));
        if (cv.startsWith('>') && !(obj.margin > num)) return false;
        if (cv.startsWith('<') && !(obj.margin < num)) return false;
        if (!cv.startsWith('>') && !cv.startsWith('<') && Math.round(obj.margin) !== Math.round(num)) return false;
      }
      if ((k === 'cost' || k === 'sell') && obj[k] !== undefined) {
        var num2 = parseFloat(cv.replace(/[<>]/g,''));
        if (cv.startsWith('>') && !(obj[k] > num2)) return false;
        if (cv.startsWith('<') && !(obj[k] < num2)) return false;
      }
      if (k === 'date' && obj.date && !obj.date.includes(cv)) return false;
    }
    return true;
  }

  function matchText(text) {
    if (!cleanQ) return true;
    return text.toLowerCase().includes(cleanQ);
  }

  // ── QUOTES ──
  if (filter === 'all' || filter === 'quotes') {
    DB.quotes.forEach(function(q) {
      var text = [q.qno, q.customer, q.project, q.title, q.site, q.status].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond(q)) {
        results.push({
          type: 'quote', id: q.id,
          title: q.qno + ' \u2014 ' + (q.customer||'No customer'),
          sub: (q.project||q.title) + (q.status ? ' \u00b7 ' + q.status : '') + ' \u00b7 \u20b9' + fmt(invoiceAmountFor(q)),
          tag: q.status, tagClass: {draft:'',sent:'tB',won:'tT',lost:'tR',invoiced:'tA',void:''}[q.status]||'',
          icon: '\ud83d\udccb',
          action: function(id){ return function(){ var qq = _byId(DB.quotes,id); if (qq && qq.status==='void') { go('quotes'); toast('That quote is void', 'warning'); } else editQ(id); }; }(q.id)
        });
      }
    });
  }

  // ── INVOICES ──
  if ((filter === 'all' || filter === 'invoices') && _pageAllowed('invoices')) {
    DB.invoices.forEach(function(inv) {
      var text = [inv.no, inv.customer, inv.qno, inv.title, inv.status].filter(Boolean).join(' ');
      var v = _invView(inv);
      if ((matchText(text) || !cleanQ) && matchCond({statuses: [v.status].concat(v.overdue ? ['overdue'] : []), date: inv.date})) {
        results.push({
          type: 'invoice', id: inv.id,
          title: (inv.no||'Invoice') + ' \u2014 ' + (inv.customer||'No customer'),
          sub: (inv.qno||'') + ' \u00b7 \u20b9' + fmt2(inv.amount) + (v.status === 'void' ? ' \u00b7 void' : ' \u00b7 balance \u20b9' + fmt2(v.balance)),
          tag: v.overdue ? 'overdue' : v.status, tagClass: {paid:'tT',partial:'tB',unpaid:'tA',overdue:'tR',void:''}[v.overdue?'overdue':v.status]||'',
          icon: '\ud83e\uddfe', action: function(id){ return function(){ go('invoices'); openInvoice(id); }; }(inv.id)
        });
      }
    });
  }

  // ── BOM TEMPLATES ──
  if (filter === 'all' || filter === 'boms') {
    DB.boms.forEach(function(b) {
      var text = [b.n, b.cat, b.specs].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:b.cat})) {
        var cost = tmplCost(b);
        results.push({
          type: 'bom', id: b.id,
          title: b.n,
          sub: b.cat + (b.specs?' \u00b7 '+b.specs:'') + ' \u00b7 ' + b.items.length + ' items' + (_canViewCost() ? ' \u00b7 \u20b9' + fmt(cost) : ''),
          tag: b.cat, tagClass: 'tA',
          icon: '\ud83d\udcd0',
          action: function(bid){ return function(){ showBomBreakdown(bid); }; }(b.id)
        });
      }
    });
  }

  // ── PRODUCTS ──
  if ((filter === 'all' || filter === 'products') && _gsAllowed('products')) {
    DB.products.forEach(function(p) {
      var text = [p.n, p.cat, p.spec].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:p.cat})) {
        results.push({
          type: 'product', id: p.id,
          title: p.n,
          sub: p.cat + (p.spec?' \u00b7 '+p.spec:''),
          tag: p.cat, tagClass: '',
          icon: '\ud83d\uddc2\ufe0f',
          action: function(){ mTab='products'; go('masters'); }
        });
      }
    });
  }

  // ── BRANDS ──
  if ((filter === 'all' || filter === 'brands') && _gsAllowed('brands')) {
    DB.brands.forEach(function(b) {
      var text = [b.n, b.cat, b.note].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:b.cat})) {
        results.push({
          type: 'brand', id: b.id,
          title: b.n,
          sub: b.cat + (b.note?' \u00b7 '+b.note:'') + (b.on?'':' \u00b7 Inactive'),
          tag: b.on?'Active':'Off', tagClass: b.on?'tT':'tR',
          icon: '\ud83c\udff7\ufe0f',
          action: function(){ mTab='brands'; go('masters'); }
        });
      }
    });
  }

  // CUSTOMERS  (status: / cost conditions do not apply to a customer)
  if ((filter === 'all' || filter === 'customers') && conditions.status === undefined) {
    DB.customers.forEach(function(cust) {
      var text=[cust.name,cust.firm,cust.city,cust.phone].filter(Boolean).join(' ');
      if (matchText(text)) {
        var qc=SU.customerQuotes(DB,cust).length;      // by customerId; the typed name only for legacy quotes with a unique customer name
        results.push({
          type:'customer',id:cust.id,
          title:cust.name+(cust.firm?' — '+cust.firm:''),
          sub:(cust.city||'')+(cust.phone?' · '+cust.phone:'')+(qc?' · '+qc+' quote'+(qc!==1?'s':''):''),
          tag:'Customer',tagClass:'tB',
          icon:'',
          action:function(){go('customers');}
        });
      }
    });
  }

  // ── PRICE ENTRIES ──  (brand x product, so ids that contain "_" are no problem). Prices are cost: view_cost + edit_masters only.
  if (filter === 'price' && _gsAllowed('price') && conditions.status === undefined) {
    DB.brands.forEach(function(b) {
      DB.products.forEach(function(p) {
        var key = b.id + '_' + p.id;
        if (!Object.prototype.hasOwnProperty.call(DB.prices, key)) return;
        var text = [b.n, p.n, p.cat].join(' ');
        if (matchText(text) || !cleanQ) {
          results.push({
            type: 'price',
            title: p.n + ' \u2014 ' + b.n,
            sub: p.cat + ' \u00b7 Rate: \u20b9' + fmt(DB.prices[key]),
            tag: '\u20b9' + fmt(DB.prices[key]), tagClass: 'tT',
            icon: '\ud83d\udcb0',
            action: function(pf){ return function(){ pmFilter = pf; go('price'); }; }(p.n)
          });
        }
      });
    });
  }

  return results.slice(0, 40);
}

// ── RENDER SEARCH PANEL ────────────────────────────────────────
function gSearchRender() {
  var panel = document.getElementById('osearchResults');
  var bar = document.getElementById('osearch-filters');
  if (!panel) return;
  if (!_gsQ) { panel.innerHTML = ''; if (bar) bar.innerHTML = ''; return; }

  if (!_gsAllowed(_gsFilter)) _gsFilter = 'all';
  _gsResults = gSearch(_gsQ, _gsFilter);

  // Filter chips live in #osearch-filters (below the input row); a role sees only the chips it may use
  if (bar) {
    bar.innerHTML = _gsFilters.filter(function(f){ return _gsAllowed(f.k); }).map(function(f){
      var cnt = gSearch(_gsQ, f.k).length;
      return '<button type="button" class="gs-chip'+(f.k===_gsFilter?' gs-chip-on':'')+'" data-f="'+esc(f.k)+'" onclick="gSearchSetFilter(this.dataset.f)">'+
        Safe.raw(f.icon)+' '+esc(f.label)+' <span style="opacity:.7;font-size:10px">('+cnt+')</span>'+
      '</button>';
    }).join('');
  }

  if (!_gsResults.length) {
    panel.innerHTML =
      '<div class="gs-empty">\ud83d\udd0d No results for <b>"'+esc(_gsQ)+'"</b><br>' +
      '<span style="font-size:11.5px;color:var(--t3);margin-top:4px;display:block">Try a different keyword or use conditions like <b>status:won</b></span></div>';
    return;
  }

  // Group by type
  var groups = {};
  var typeLabels = {quote:'\ud83d\udccb Quotes', invoice:'\ud83e\uddfe Invoices', customer:'\ud83d\udc64 Customers', bom:'\ud83d\udcd0 Templates', product:'\ud83d\uddc2\ufe0f Products', brand:'\ud83c\udff7\ufe0f Brands', price:'\ud83d\udcb0 Prices'};
  _gsResults.forEach(function(r){ if (!groups[r.type]) groups[r.type] = []; groups[r.type].push(r); });

  var html = '';
  var itemIdx = 0, shown = [];
  ['quote','invoice','customer','bom','product','brand','price'].forEach(function(type) {
    if (!groups[type]) return;
    html += '<div class="gs-section">'+esc(typeLabels[type])+' ('+groups[type].length+')</div>';
    groups[type].slice(0,8).forEach(function(r) {
      shown.push(r);
      html += '<div class="gs-item" role="option" data-idx="'+itemIdx+'" onclick="gSearchGo('+itemIdx+')">'+
        '<div class="gs-ico">'+esc(r.icon)+'</div>'+
        '<div style="flex:1;min-width:0">'+
          '<div class="gs-main">'+esc(r.title)+'</div>'+
          '<div class="gs-sub">'+esc(r.sub)+'</div>'+
        '</div>'+
        (r.tag?'<div class="gs-tag '+Safe.attr(r.tagClass||'')+'">'+esc(r.tag)+'</div>':'')+
      '</div>';
      itemIdx++;
    });
  });
  _gsResults = shown;           // index in the panel == index in _gsResults (only the first 8 per group are shown)
  panel.innerHTML = html;
}

function gSearchGo(idx) {
  var r = _gsResults[idx];
  if (!r || typeof r.action !== 'function') return;
  closeOdooSearch();            // selecting a result closes the panel
  try { r.action(); }
  catch(e) { toast('Error: '+e.message, 'error'); }
}

// ── KEYBOARD SHORTCUTS (Esc / Ctrl+S / Ctrl+N / Ctrl+K are in _initGlobalKeys) ──
// true while something sits on top of the page: global search, command palette, notes panel, a dialog, the home menu or the login screen
function _overlayOpen() {
  function on(id, cls) { var el = document.getElementById(id); return !!el && el.classList.contains(cls || 'open'); }
  if (on('osearchOverlay') || on('osearchPanel') || on('cmd-ov') || on('qnotes-pan') || on('mo', 'on')) return true;
  if (document.body.classList.contains('o-home-open')) return true;
  var ls = document.getElementById('login-screen');
  return !!ls && ls.style.display !== 'none';
}
// true when the key press belongs to a text field (typing, native undo, etc.)
function _isTextTarget(el) {
  if (!el) return false;
  var t = el.tagName;
  if (t === 'TEXTAREA' || t === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (t === 'INPUT') return !/^(checkbox|radio|range|button|submit|reset|color|file|image)$/i.test(el.type || 'text');
  return false;
}
document.addEventListener('keydown', function(e) {
  var mod = e.ctrlKey || e.metaKey;
  var typing = _isTextTarget(document.activeElement);
  // Undo / redo of the estimate must not steal Ctrl+Z from text fields (they keep their own undo)
  if (mod && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
    if (typing) return;
    if (PAGE==='build') { e.preventDefault(); bldUndo(); }
    return;
  }
  if ((mod && e.shiftKey && (e.key === 'z' || e.key === 'Z')) || (mod && (e.key === 'y' || e.key === 'Y'))) {
    if (typing) return;
    if (PAGE==='build') { e.preventDefault(); bldRedo(); }
    return;
  }
  if (!mod && !e.altKey && !typing && CURRENT_USER && !_overlayOpen()) {
    if (e.key==='d'||e.key==='D') { e.preventDefault(); go('dash'); return; }
    if (e.key==='n'||e.key==='N') { e.preventDefault(); newQuote(); return; }
    if (e.key==='q'||e.key==='Q') { e.preventDefault(); go('quotes'); return; }
    if (e.key==='p'||e.key==='P') { e.preventDefault(); go('price'); return; }
    if (e.key === '/') { e.preventDefault(); openOdooSearch(); return; }
  }
});


// Bring older saved quotes / invoices to the current shape (idempotent, runs after every load):
// one lowercase status set, inv.no (not invno), payments array, due dates, counters caught up with existing numbers.
function _normaliseSalesData() {
  _ensureCounters();
  var t = today();
  DB.quotes.forEach(function(q) {
    q.status = SalesUtils.normStatus(q.status);
    if (!q.createdAt && q.savedAt) q.createdAt = q.savedAt;
  });
  DB.invoices.forEach(function(i) { SalesUtils.migrateInvoice(i, t); });
  DB.invoices.forEach(function(i) {
    var p = SalesUtils.parseInvoiceNo(i.no);
    if (p && p.seq > (DB.counters.invoice[p.fy] || 0)) DB.counters.invoice[p.fy] = p.seq;
  });
}

// Safe init — works whether DOM is ready or not
function applySidebarMode(mode) {
  var side = document.getElementById('side');
  var lay  = document.querySelector('.lay');
  CO.sidebarMode = mode;
  if (!side) { try{localStorage.setItem('ms_sidebar',mode);}catch(e){} return; }
  if (mode==='hide') {
    side.style.display='none';
  } else if (mode==='auto') {
    var mobile = window.innerWidth < 768;
    side.style.display = mobile ? 'none' : '';
  } else {
    side.style.display='';
  }
  try{localStorage.setItem('ms_sidebar',mode);}catch(e){}
}
function loadUIPrefs() {
  try {
    var sb = localStorage.getItem('ms_sidebar');   if (sb) applySidebarMode(sb);
    /* the removed "UI Design System" preferences: forget what an older version stored */
    ['ms_uishape','ms_bstyle','ms_anim','ms_font','ms_density'].forEach(function(k){ localStorage.removeItem(k); });
    var de = document.documentElement; ['shape','bstyle','anim','density'].forEach(function(k){ if (de.dataset) delete de.dataset[k]; });
  } catch(e) {}
}

/* ── BREADCRUMB SYSTEM ── */
var _bcHistory = [];  // [{page, label}]
function _bcPush(pg, label) {
  _bcHistory = _bcHistory.filter(function(h){return h.page!==pg;});
  _bcHistory.push({page:pg, label:label||pg});
  if (_bcHistory.length > 8) _bcHistory.shift();
  _bcRender();
}
function _bcRender() {
  var el = document.getElementById('breadcrumb');
  if (!el) return;
  var last5 = _bcHistory.slice(-5);
  if (last5.length < 2) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  el.innerHTML = last5.map(function(h, i) {
    var isLast = i === last5.length - 1;
    var sep = i > 0 ? '<span class="breadcrumb-sep">›</span>' : '';
    var cls = 'breadcrumb-item' + (isLast ? ' active' : '');
    if (isLast) return sep + '<span class="' + cls + '">' + esc(h.label) + '</span>';
    return sep + '<span class="' + cls + '" onclick="' + Safe.call('go', h.page) + '">' + esc(h.label) + '</span>';
  }).join('');
}


function _initApp() {
  _loadCompanies();
  _loadUsers();
  _loadSession();
  loadUIPrefs();
  loadCoFromCompany(CURRENT_COMPANY_ID);
  _applyDevSeed();
  restoreDB();
  _seedUid();
  if (!DB.activity) DB.activity = [];
  if (typeof _loadRecent==='function') _loadRecent();
  if (typeof _restoreSidebarState==='function') _restoreSidebarState();
  newQuote(true);
  if (!CURRENT_USER) { showLoginScreen(); } else { go('dash'); }
  _updateHeaderCompany();
  /* the Customer boxes of steps 2 and 3 keep BLD.customerId in step with the typed name (their own handler sets BLD.customer first) */
  document.addEventListener('input', function(e){ var t=e.target; if (t && (t.id==='b-cust' || t.id==='s3-cust')) _custSyncLink(); });
  setTimeout(checkDraftRestore, 800);
  applyAutoSaveInterval();
  window.addEventListener('beforeunload', function(){if(_autoSaveDirty&&PAGE==='build')autoSaveNow();});
  // Responsive nav toggle for mobile
  var navBtn  = document.getElementById('nav-toggle');
  var sideEl  = document.getElementById('side');
  if (navBtn && sideEl) {
    navBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      var open = sideEl.classList.toggle('nav-open');
      navBtn.setAttribute('aria-expanded', String(open));
      var ov=document.getElementById('nav-overlay');
      if(ov) ov.style.display = open ? 'block' : 'none';
    });
    document.addEventListener('click', function(e) {
      if (sideEl.classList.contains('nav-open') && !sideEl.contains(e.target)) {
        sideEl.classList.remove('nav-open');
        navBtn.setAttribute('aria-expanded','false');
        var ov=document.getElementById('nav-overlay');
        if(ov) ov.style.display='none';
      }
    });
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _initApp);
} else {
  _initApp();
}



/* ── Help Menu ─────────────────────────────────────────────── */
function toggleHelp(e) {
  if (e) e.stopPropagation();
  var menu = document.getElementById('help-menu');
  var btn  = document.getElementById('sftr-help-btn');
  if (!menu) return;
  var open = menu.classList.toggle('open');
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
function closeHelp() {
  var m = document.getElementById('help-menu');
  if (m) m.classList.remove('open');
  var btn = document.getElementById('sftr-help-btn');
  if (btn) btn.setAttribute('aria-expanded','false');
}
document.addEventListener('click', function(e) {
  var btn  = document.getElementById('sftr-help-btn');
  var menu = document.getElementById('help-menu');
  if (!menu) return;
  if (!menu.contains(e.target) && (!btn || !btn.contains(e.target)))
    closeHelp();
}, false);

/* ── How to Use Guide ─────────────────────────────────────── */
function showHowTo() {
  var html = '<div style="max-height:62vh;overflow-y:auto;padding-right:4px"><div style="display:flex;flex-direction:column;gap:13px">' +
  htSection('1','','First-Time Setup',
    'Go to <b>Company Setup</b> in the sidebar. Fill in your company name, address, GSTIN, bank details, and upload your logo. This information prints on every quotation.',
    [['Company Name','Appears on all print headers'],['GSTIN','Printed on proforma invoice'],
     ['Logo','Auto-resized and stored in browser'],['Quote Prefix','e.g. Q, INV — prefix for quote numbers']]
  ) +
  htSection('2','','Set Up Price Matrix',
    'Go to <b>Price Matrix</b>. For each Product × Brand combination, enter your landing cost. These rates auto-fill when you build BOMs.',
    [['Fill rates','Click any cell and type your rate'],['Empty cell','Product won\u2019t be auto-priced in BOM'],
     ['Search filter','Type to filter products instantly'],['Brand filter','Narrow by one brand']]
  ) +
  htSection('3','','Create a Quotation',
    'Click <b>New Estimate</b> in the sidebar to start the 4-step wizard.',
    [['Step 1','Select BOM templates (DCDB, ACDB, etc.)'],['Step 2','Choose brands, adjust qty per component'],
     ['Step 3','Set BOM qty, markup %, freight, GST'],['Step 4','Review, save, print proforma invoice']]
  ) +
  htSection('4','','Build Custom BOM Templates',
    'In <b>All Masters \u2192 BOM Templates</b>, create reusable box templates with custom rates.',
    [['Create','+ Build New Template button'],['Edit','\u270F Edit button on any template'],
     ['Clone','Duplicate to start a variation'],['Load','Use in Step 1 immediately']]
  ) +
  htSection('5','','Track Quotations',
    'In <b>Quotes</b>, update status as your deal progresses. Print, edit, purchase list, or invoice from any saved quote.',
    [['Draft','Newly created'],['Sent','Shared with customer'],
     ['Won / Lost','Mark outcome'],['Invoice','Generate from won quote']]
  ) +
  '</div></div>';
  openMo(' How to Use — MY SOLAR Box Estimator', html, null);
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='580px';
    var mf=document.getElementById('mo-f');  if(mf) mf.innerHTML='<button class="sm bA" onclick="closeMo()">Got it </button>';
  },30);
}

function htSection(num, ico, title, desc, rows) {
  return '<div style="background:var(--s1);border:1.5px solid var(--bdr);border-radius:10px;overflow:hidden">' +
    '<div style="background:linear-gradient(135deg,var(--A),var(--Adk));padding:11px 16px;display:flex;align-items:center;gap:10px">' +
      '<span style="background:rgba(255,255,255,.2);width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:var(--s0);flex-shrink:0">' + esc(num) + '</span>' +
      '<span style="font-size:14px">' + esc(ico) + '</span>' +
      '<span style="font-weight:800;font-size:14px;color:var(--s0)">' + esc(title) + '</span>' +
    '</div>' +
    '<div style="padding:12px 16px">' +
      '<p style="font-size:13px;color:var(--t0);margin-bottom:10px;line-height:1.65">' + Safe.raw(desc) + '</p>' +   /* desc: constant help text that may contain <b> (callers pass literals only) */
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
        rows.map(function(r){
          return '<div style="display:flex;align-items:flex-start;gap:6px;font-size:12px">' +
            '<span style="color:var(--A);font-weight:800;min-width:64px;flex-shrink:0">' + esc(r[0]) + '</span>' +
            '<span style="color:var(--t2)">' + esc(r[1]) + '</span></div>';
        }).join('') +
      '</div>' +
    '</div>' +
  '</div>';
}

/* ── Keyboard Shortcuts ─────────────────────────────────────── */
function showKeyboardShortcuts() {
  var shortcuts = [
    ['Ctrl + K', 'Open global search'],
    ['/', 'Open global search (when not typing)'],
    ['↑↓', 'Navigate search results'],
    ['Enter', 'Open selected result'],
    ['Esc', 'Close search / modal'],
    ['Ctrl + S', 'Save quote (in wizard)'],
    ['N', 'New estimate (from any screen)'],
    ['P', 'Focus price matrix'],
    ['D', 'Go to dashboard'],
    ['Q', 'Go to quotes'],
  ];
  openMo('\u2328\uFE0F Keyboard Shortcuts',
    '<div style="display:flex;flex-direction:column;gap:7px">' +
    shortcuts.map(function(s){
      return '<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 13px;background:var(--s1);border-radius:var(--r2)">' +
        '<span style="font-size:13px;color:var(--t1)">' + esc(s[1]) + '</span>' +
        '<kbd style="background:var(--s0);border:1.5px solid var(--bdr);border-radius:5px;padding:4px 11px;font-size:12px;font-family:monospace;font-weight:800;color:var(--t0);box-shadow:0 2px 0 var(--bdr2)">' + esc(s[0]) + '</kbd>' +
      '</div>';
    }).join('') +
    '</div>',
    null
  );
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='400px';
  },30);
}

/* ── Quick Reference ─────────────────────────────────────────── */
function showQuickRef() {
  openMo('\u26A1 Quick Reference',
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;max-height:60vh;overflow-y:auto">' +
    [
      [' Dashboard',    ['Pipeline by status','Win rate calc','Recent activity','Quick-start estimate']],
      [' Wizard',       ['Multi-BOM quotation','Per-BOM brand select','Qty × Rate (+ markup) = total','Print proforma invoice']],
      [' Price Matrix', ['Product × Brand rates','Live filter','Auto-saves to browser','Priced brands ✓ shown']],
      [' Quotes',       ['Draft\u2192Won\u2192Invoice','Text + status filter','Print proforma','Generate purchase list']],
      [' Masters',      ['Brands & products','BOM template builder','Category management','Clone & edit templates']],
      [' Company',      ['Logo upload + resize','GSTIN & bank details','Default quote terms','Saved to browser']],
    ].map(function(s){
      return '<div style="background:var(--s1);border:1.5px solid var(--bdr);border-radius:9px;padding:12px 14px">' +
        '<div style="font-size:13px;font-weight:900;color:var(--t0);margin-bottom:8px">' + esc(s[0]) + '</div>' +
        '<ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px">' +
        s[1].map(function(item){
          return '<li style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--t2)">' +
            '<span style="color:var(--A);font-size:8px">\u25C6</span>' + esc(item) + '</li>';
        }).join('') + '</ul></div>';
    }).join('') +
    '</div>',
    null
  );
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='620px';
  },30);
}



/* ═══════════════════════════════════════════════════════════════
   GAP FEATURES: Customer DB · Dashboard Charts · Export · 
   Discount · Expiry Alerts · WhatsApp/Email Share · Dark Mode
═══════════════════════════════════════════════════════════════ */


/* ── 2. DASHBOARD CHARTS ──────────────────────────────────── */
function drawDashCharts() {
  setTimeout(function() {
    try { drawPipelineBar(); } catch(e){}
    try { drawWinRateDonut(); } catch(e){}
    try { drawMonthlyBar(); } catch(e){}
  }, 80);
}

// Chart values come from the same helper as the KPI cards: payable total (final), void quotes left out.
function _chartEmpty(ctx, W, H, msg) {
  var _t3c = getComputedStyle(document.documentElement).getPropertyValue('--t3').trim() || '#9AA0AC';
  ctx.fillStyle = _t3c; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(msg, W/2, H/2);
}
function drawPipelineBar() {
  var cv = document.getElementById('cv-pipeline');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  var D = SalesUtils.dashStats(DB.quotes, invoiceAmountFor, quoteMarkupBasis);
  var statuses = ['draft','sent','won','lost','invoiced'];
  var colors   = ['#aaa090','#1848a0','#0b6960','#b31818','#c8700a'];
  var labels   = ['Draft','Sent','Won','Lost','Invoiced'];
  var vals = statuses.map(function(s){ return D.byStatus[s].value; });
  if (!D.total) { _chartEmpty(ctx, W, H, 'No quotes yet'); return; }
  var max = Math.max.apply(null, vals) || 1;
  var bw = Math.floor((W-40) / statuses.length) - 6;
  statuses.forEach(function(s,i) {
    var bh = Math.max(2, Math.round((vals[i]/max)*(H-40)));
    var x = 20 + i*(bw+6);
    var y = H - 30 - bh;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x,y,bw,bh,4) : ctx.rect(x,y,bw,bh);
    ctx.fill();
    var _t2c = getComputedStyle(document.documentElement).getPropertyValue('--t2').trim() || '#888';
    ctx.fillStyle = _t2c;
    ctx.font = '500 10px Inter,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], x+bw/2, H-8);
    if (vals[i] > 0) {
      ctx.fillStyle = colors[i];
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('\u20b9'+fmtK(vals[i]), x+bw/2, y-4);
    }
  });
}

function drawWinRateDonut() {
  var cv = document.getElementById('cv-donut');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  var D = SalesUtils.dashStats(DB.quotes, invoiceAmountFor, quoteMarkupBasis);
  var won = D.wonCount, lost = D.lostCount;       // won includes invoiced
  var total = won + lost;
  var cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 10;
  if (total === 0) {
    ctx.strokeStyle = '#e0dbd0';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx,cy,r-7,0,Math.PI*2); ctx.stroke();
    _chartEmpty(ctx, W, H + 8, 'No decided quotes');
    return;
  }
  var winAngle = (won/total)*Math.PI*2;
  // Lost arc
  ctx.strokeStyle = '#fde8e8'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx,cy,r-7, -Math.PI/2+winAngle, -Math.PI/2+Math.PI*2); ctx.stroke();
  // Won arc
  ctx.strokeStyle = '#0b6960'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx,cy,r-7, -Math.PI/2, -Math.PI/2+winAngle); ctx.stroke();
  // Center text
  ctx.fillStyle = '#0b6960'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign='center';
  ctx.fillText(Math.round((won/total)*100)+'%', cx, cy+2);
  ctx.fillStyle = '#aaa090'; ctx.font = '10px sans-serif';
  ctx.fillText('Win Rate', cx, cy+16);
}

function _wonDateOf(q) {
  // date the quote was won; older records without wonAt fall back to the invoice date, then the quote date
  if (q.wonAt) return q.wonAt;
  var inv = (DB.invoices||[]).filter(function(i){ return _eqId(i.qid, q.id) && !i.void; })[0];
  return (inv && inv.date) || q.date || '';
}
function drawMonthlyBar() {
  var cv = document.getElementById('cv-monthly');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  var months = SalesUtils.monthlyWon(DB.quotes, invoiceAmountFor, today(), 6, _wonDateOf);
  var vals = months.map(function(m){ return m.value; });
  if (!vals.some(function(v){ return v > 0; })) { _chartEmpty(ctx, W, H, 'No won quotes yet'); return; }
  var max = Math.max.apply(null,vals)||1;
  var bw = Math.floor((W-30)/months.length) - 4;
  months.forEach(function(mo,i){
    var bh = Math.max(2,Math.round((vals[i]/max)*(H-36)));
    var x = 15 + i*(bw+4);
    var y = H-26-bh;
    ctx.fillStyle = vals[i]>0 ? '#c8700a' : '#e4e0d8';
    ctx.fillRect(x,y,bw,bh);
    ctx.fillStyle = '#78705e'; ctx.font='10px sans-serif'; ctx.textAlign='center';
    ctx.fillText(new Date(mo.year, mo.month, 1).toLocaleString('en-IN',{month:'short'}), x+bw/2, H-8);
    if (vals[i]>0) {
      ctx.fillStyle='#7c3e04'; ctx.font='bold 9px sans-serif';
      ctx.fillText(fmtK(vals[i]), x+bw/2, y-3);
    }
  });
}

function fmtK(n) {
  var v = +n || 0;
  if (v < 0) return '-' + fmtK(-v);
  if (v>=100000) return (v/100000).toFixed(1)+'L';
  if (v>=1000)   return (v/1000).toFixed(0)+'K';
  return String(Math.round(v));
}

/* ── 3. EXPORT (CSV) ──────────────────────────────────────── */
function exportQuotesCSV() {
  var cost = _canViewCost();
  /* every money column on its own: subtotal, freight, other, discount, taxable, GST, round-off, payable (QA 2, Q2-L13) */
  var head = ['Quote No','Customer','Project','Site','Date','Status'].concat(cost?['Cost']:[]).concat(SalesUtils.QUOTE_CSV_MONEY).concat(cost?['Markup%']:[]).concat(['Saved At','BOMs','Void reason']);
  var rows = [head];
  DB.quotes.forEach(function(q){
    rows.push([q.qno, q.customer||'', q.project||'', q.site||'', q.date||'', q.status||''].concat(cost?[q.cost||0]:[])
      .concat(SalesUtils.quoteCsvMoney(q, invoiceAmountFor(q))).concat(cost?[q.margin||0]:[]).concat([q.savedAt||'', (q.boms||[]).length, q.voidReason||'']));
  });
  downloadCSV('MY_SOLAR_Quotes_'+today()+'.csv', rows);
  toast('Exported '+DB.quotes.length+' quotes');
}

function exportInvoicesCSV() {
  if (!_needPage('invoices')) return;
  var rows = [['Invoice No','Quote No','Customer','Title','Date','Due Date','Amount','Received','Balance','Status','Note','UPI']];
  DB.invoices.forEach(function(i){
    rows.push([i.no,i.qno,i.customer||'',i.title||'',i.date,i.dueDate||'',i.amount,SalesUtils.invoicePaid(i),SalesUtils.invoiceBalance(i),SalesUtils.invoiceStatus(i),i.note||'',CO.upi||'']);
  });
  downloadCSV('MySolar_Invoices_'+today()+'.csv', rows);
  toast('Invoices exported');
}
function exportPurchaseCSV() {
  if (!_needPage('purchase')) return;
  if (!_canViewCost()) { toast('Purchase rates are for admin / manager only', 'warning'); return; }
  var rows = [['Quote No','Customer','Date','Items','Total ₹']];
  DB.purchases.forEach(function(p){
    if (p.void) return;
    var tc = round2(p.items.reduce(function(s,i){return s+round2((+i.qty||0)*(+(i.pRate!==undefined?i.pRate:i.rate)||0));},0));   // each line rounded, then added (QA 2, Q2-L8)
    rows.push([p.qno,p.customer||'',p.date,p.items.length,tc]);
  });
  downloadCSV('MY_SOLAR_Purchases_'+today()+'.csv', rows);
  toast('✓ Purchase lists exported');
}


/* ── 4. QUOTE EXPIRY ALERTS ───────────────────────────────── */
// Days left on a quote's validity: 0 = last valid day, negative = expired, null = unknown.
// '30 Days', '2 Weeks', '1 Month' or a plain number of days are all understood (see SalesUtils.parseValidityDays).
function quoteExpireDays(q) {
  if (!q) return null;
  return SalesUtils.daysLeft(q.date, q.validity, today());
}

function _quoteIsClosed(q) { return q.status === 'won' || q.status === 'lost' || q.status === 'invoiced' || q.status === 'void'; }

function expiryBadge(q) {
  if (_quoteIsClosed(q)) return '';
  var d = quoteExpireDays(q);
  if (d === null) return '';
  if (d < 0)  return '<span class="tag" style="background:var(--Rlt);color:var(--R);font-size:9.5px">Expired</span>';
  if (d === 0) return '<span class="tag" style="background:var(--Rlt);color:var(--R);font-size:9.5px">Expires today</span>';
  if (d <= 3) return '<span class="tag" style="background:var(--Rlt);color:var(--R);font-size:9.5px">Expires in '+Safe.num(d,0)+'d</span>';
  if (d <= 7) return '<span class="tag" style="background:var(--Alt);color:var(--Adk);font-size:9.5px">'+Safe.num(d,0)+'d left</span>';
  return '';
}

// open quotes that run out within 7 days (already expired ones are not "expiring soon")
function getExpiringQuotes() {
  return DB.quotes.filter(function(q){
    if (_quoteIsClosed(q)) return false;
    return SalesUtils.isExpiringSoon(quoteExpireDays(q), 7);
  });
}

/* ── 5. WHATSAPP / EMAIL SHARE ────────────────────────────── */
function shareQuote(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  var expiring = expiryBadge(q);
  var msg =
    '*Quotation from ' + (CO.name||'MY SOLAR') + '*\n\n' +
    'Quote No: ' + q.qno + '\n' +
    'Customer: ' + (q.customer||'—') + '\n' +
    'Project: '  + (q.project||'—')  + '\n' +
    'Date: '     + q.date + '\n' +
    'Validity: ' + (q.validity||'30 Days') + '\n\n' +
    'Total Amount: \u20b9' + fmt(invoiceAmountFor(q)) + (q.discount?' ('+q.discount+'% disc)':'') + '\n\n' +
    'Terms: ' + (q.terms||'') + '\n\n' +
    'Please confirm your order.\n' +
    'For queries, call: ' + (CO.phone||'') + '\n' +
    (CO.email ? 'Email: ' + CO.email : '');

  openMo('\ud83d\udcf1 Share Quote ' + q.qno,
    '<div style="display:flex;flex-direction:column;gap:10px">' +
    '<textarea id="share-msg" rows="12" style="width:100%;font-family:inherit;font-size:12.5px;'+
      'border:1.5px solid var(--bdr);border-radius:var(--r);padding:10px;resize:vertical;background:var(--s1)">'+
      esc(msg) + '</textarea>' +
    '<div style="display:flex;gap:8px">' +
      '<button class="sm bT" onclick="shareViaWhatsApp()" style="gap:6px;flex:1">'+
        '<span style="font-size:16px">\ud83d\udcac</span> WhatsApp</button>' +
      '<button class="sm bA" data-qno="' + esc(q.qno) + '" data-cust="' + esc(q.customer||'') + '" onclick="shareViaEmail(this.dataset.qno,this.dataset.cust)" style="gap:6px;flex:1">'+
        '<span style="font-size:16px">\ud83d\udce7</span> Email</button>' +
      '<button class="sm" onclick="copyShareMsg()" style="gap:6px;flex:1">'+
        '\ud83d\udccb Copy</button>' +
    '</div>' +
    '</div>',
    null
  );
  setTimeout(function(){ var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='520px'; },30);
}

function shareViaWhatsApp() {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  var text = encodeURIComponent(msg.value);
  window.open('https://wa.me/?text='+text, '_blank');   // REVIEW-accepted: fixed https origin, the message is encodeURIComponent()'d
}

function shareViaEmail(qno, customer) {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  var subject = encodeURIComponent('Quotation ' + qno + ' from ' + (CO.name||'MY SOLAR'));
  var body = encodeURIComponent(msg.value);
  window.location.href = 'mailto:?subject='+subject+'&body='+body;   // REVIEW-accepted: fixed mailto: scheme, subject and body are encodeURIComponent()'d
}

function copyShareMsg() {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  msg.select();
  try {
    document.execCommand('copy');
    toast('\u2713 Message copied to clipboard');
  } catch(e) {
    navigator.clipboard && navigator.clipboard.writeText(msg.value).then(function(){
      toast('\u2713 Copied!');
    });
  }
}

/* ── 7. EXPIRY ALERT on Dashboard ────────────────────────── */
function rExpiryAlerts() {
  var exp = getExpiringQuotes();
  if (!exp.length) return '';
  return '<div class="card p4" style="border-left:4px solid var(--R);background:var(--Rlt);margin-bottom:14px">' +
    '<div class="flex ic g2 mb2"><span style="color:var(--R);display:inline-flex">'+svgIcon('alert',18)+'</span>'+
    '<span class="fw7" style="color:var(--R)">' + exp.length + ' Quote' + (exp.length>1?'s':'')+
    ' expiring soon</span></div>' +
    '<div style="display:flex;flex-direction:column;gap:4px">' +
    exp.slice(0,5).map(function(q){
      var d = quoteExpireDays(q);
      return '<div class="flex ic jb" style="font-size:12.5px">'+
        '<span class="fw6">'+esc(q.qno)+' — '+esc(q.customer||'—')+'</span>'+
        '<span style="color:var(--R);font-weight:700">'+(d===0?'Expires today':Safe.num(d,0)+'d left')+'</span>'+
      '</div>';
    }).join('') +
    (exp.length>5?'<div class="tx-xs tx-m">…and '+(exp.length-5)+' more</div>':'')+
    '</div></div>';
}

/* ── 8. ACTIVITY LOG (enhanced) ──────────────────────────── */
function rActivityLog() {
  if (!DB.activity.length) return '<div class="tx-sm tx-m" style="text-align:center;padding:20px">No activity yet</div>';
  return '<div style="display:flex;flex-direction:column;gap:0">' +
    DB.activity.slice(0,100).map(function(a, i) {
      var am = String(a && a.msg != null ? a.msg : '');          // imported data: always text
      var dotColor = am.includes('saved')||am.includes('Quote') ? 'var(--A)' :
          am.includes('Invoice') ? 'var(--B)' :
          am.includes('Purchase') ? 'var(--T)' :
          (am.includes('Markup')||am.includes('Margin')) ? 'var(--P)' : 'var(--t3)';
      return '<div style="display:flex;align-items:flex-start;gap:10px;padding:8px 0;'+
        (i<Math.min(DB.activity.length,100)-1?'border-bottom:1px solid var(--bdr)':'')+'">' +
        '<span style="width:8px;height:8px;border-radius:50%;background:'+dotColor+';flex-shrink:0;margin-top:5px"></span>'+
        '<div style="flex:1;min-width:0">'+
          '<div style="font-size:12.5px;font-weight:600;color:var(--t0)">'+esc(am)+'</div>'+
          '<div style="font-size:11px;color:var(--t3)">'+esc(SalesUtils.logLine(a))+'</div>'+
        '</div></div>';
    }).join('') +
    '</div>';
}

function showActivityLog() {
  openMo('\ud83d\udcdd Activity Log', rActivityLog(), null);
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx'); if(mb){mb.style.maxWidth='520px';}
    var mf=document.getElementById('mo-f'); if(mf) mf.innerHTML=(_isAdmin()?'<button class="sm bG" onclick="clearActivityLog()">Clear</button>':'')+'<button class="sm" onclick="closeMo()">Close</button>';
  },30);
}
/* Only an administrator may clear the log (QA 2, Q2-M6); the clearing itself is the first entry of the new log. */
function clearActivityLog() {
  if (!_isAdmin()) { toast('Only an administrator can clear the activity log', 'warning'); return; }
  var n = (DB.activity || []).length;
  if (n && !confirm('Clear the whole activity log (' + n + ' entries)? This cannot be undone.')) return;
  DB.activity = [];
  log('Activity log cleared (' + n + ' entries)');
  persistDB();
  closeMo();
  toast('Activity log cleared');
}

/* ═══════════════════════════════════════════════════════
   COMMAND PALETTE
═══════════════════════════════════════════════════════ */
var _cmdOpen = false;
var _cmdIdx  = -1;
var _cmdItems = [];

/* Every palette entry carries a function (run), never a code string: nothing is evaluated, and a record id
   (quote search results) is only ever captured as DATA in a closure. */
var CMD_ACTIONS = [
  {ico:'',  label:'New Estimate',          sub:'Start a new quote wizard',        key:'N',  perm:'quote', run:function(){ newQuote(); }},
  {ico:'', label:'View Quotes',            sub:'All quotations list',             key:'Q',  page:'quotes',    run:function(){ go('quotes'); }},
  {ico:'', label:'Dashboard',              sub:'KPIs, pipeline, analytics',       key:'D',  page:'dash',      run:function(){ go('dash'); }},
  {ico:'', label:'Customers',              sub:'Customer database',               key:'',   page:'customers', run:function(){ go('customers'); }},
  {ico:'', label:'Purchase Lists',         sub:'Component procurement',           key:'',   page:'purchase',  run:function(){ go('purchase'); }},
  {ico:'', label:'Invoices',               sub:'Billing & payments',              key:'',   page:'invoices',  run:function(){ go('invoices'); }},
  {ico:'', label:'Price Matrix',           sub:'Brand × product rates',           key:'P',  page:'price', perm:'view_cost', run:function(){ go('price'); }},
  {ico:'',  label:'Masters',               sub:'Products, brands, templates',     key:'',   page:'masters',   run:function(){ go('masters'); }},
  {ico:'', label:'Company Profile',        sub:'Logo, address, defaults',         key:'',   page:'profile', perm:'edit_profile', run:function(){ go('profile'); }},
  {ico:'', label:'Cost Breakdown',         sub:'Open breakdown for active BOM',   key:'B',  perm:'view_cost', run:function(){ showBomBreakdownForQuote(BLD.activeBom); }},
  {ico:'', label:'Save Quote',             sub:'Save current estimate',           key:'S',  perm:'quote', run:function(){ saveQuote(); }},
  {ico:'',  label:'Print / PDF',           sub:'Print or save as PDF',            key:'',   perm:'quote', run:function(){ printWithBOMSelector(); }},
  {ico:'↓',  label:'Export Quotes CSV',      sub:'Download all quotes',             key:'',   page:'quotes',    run:function(){ exportQuotesCSV(); }},
  {ico:'↓',  label:'Export Price CSV',       sub:'Download price matrix',           key:'',   page:'price', perm:'view_cost', run:function(){ exportPriceCSV(); }},
  {ico:'', label:'Activity Log',           sub:'See recent actions',              key:'',   run:function(){ showActivityLog(); }},
  {ico:'', label:'How to Use',             sub:'Open usage guide',                key:'',   run:function(){ showHowTo(); }},
  {ico:'⌨', label:'Keyboard Shortcuts',    sub:'View all shortcuts',              key:'/',  run:function(){ showKeyboardShortcuts(); }},
];
/* An entry is offered only when the role may open its page (page) and holds its permission (perm): the same rules as go() and the buttons. */
function _cmdAllowed(a) {
  if (!a) return false;
  if (a.page && !_pageAllowed(a.page)) return false;
  if (a.perm && !_userCan(a.perm)) return false;
  return true;
}

function openCmdPal() {
  var pal = document.getElementById('cmd-ov');
  var inp = document.getElementById('cmd-input');
  if (!pal) return;
  _cmdOpen = true;
  pal.classList.add('open');
  setTimeout(function(){ if(inp) inp.focus(); }, 50);
  renderCmdResults('');
}
function closeCmdPal() {
  var pal = document.getElementById('cmd-ov');
  if (pal) pal.classList.remove('open');
  _cmdOpen = false;
  _cmdIdx  = -1;
}
function renderCmdResults(q) {
  var el = document.getElementById('cmd-results');
  if (!el) return;
  q = String(q == null ? '' : q).toLowerCase().trim();
  _cmdItems = [];
  var matched = [];

  var allowed = CMD_ACTIONS.filter(_cmdAllowed);     // entries the role may not use are never offered (QA 2, Q2-H2)
  if (!q) {
    matched = allowed.slice(0, 8);
  } else {
    matched = allowed.filter(function(a) {
      return String(a.label || '').toLowerCase().includes(q) || String(a.sub || '').toLowerCase().includes(q);
    });
    // Also search quotes: the id is captured as data in the closure, it is never written into code or markup
    var qMatches = DB.quotes.filter(function(qo) {
      return [qo.qno, qo.customer, qo.project].filter(Boolean).join(' ').toLowerCase().includes(q);   // a missing customer is not the text "undefined"
    }).slice(0, 4).map(function(qo) {
      var qid = qo.id;
      return {ico:'', label: qo.qno + ' — ' + (qo.customer||'No customer'),
              sub: '₹' + fmt(invoiceAmountFor(qo)) + ' · ' + qo.status, key:'', run: function(){ editQ(qid); }};
    });
    matched = matched.concat(qMatches);
  }
  if (!matched.length) {
    el.innerHTML = '<div id="cmd-empty">No results for "' + esc(q) + '"</div>';
    _cmdItems = [];
    return;
  }
  _cmdItems = matched;
  el.innerHTML = (q ? '' : '<div class="cmd-section">Quick Actions</div>') +
    matched.map(function(a, i) {
      return '<div class="cmd-item' + (i===_cmdIdx?' active':'') + '" data-idx="'+i+'" onclick="execCmdItem('+i+')">'+
        '<div class="cmd-ico2" style="font-size:11px;font-weight:700">'+esc((String(a.label||'?')).charAt(0).toUpperCase())+'</div>'+
        '<div style="flex:1;min-width:0">'+
          '<div class="cmd-label">'+esc(a.label)+'</div>'+
          '<div class="cmd-sub">'+esc(a.sub || '')+'</div>'+
        '</div>'+
        (a.key ? '<kbd class="cmd-kbd">'+esc(a.key)+'</kbd>' : '')+
      '</div>';
    }).join('');
}
function execCmdItem(idx) {
  var action = _cmdItems[idx];
  if (!action || typeof action.run !== 'function') return;
  closeCmdPal();
  setTimeout(function() { try { action.run(); } catch(e) { toast(' ' + e.message); } }, 60);
}
function cmdPalKey(e) {
  if (!_cmdOpen) return;
  if (e.key === 'Escape') { closeCmdPal(); e.preventDefault(); return; }
  var inp = document.getElementById('cmd-input'), val = inp ? inp.value : '';
  if (e.key === 'ArrowDown') {
    _cmdIdx = Math.min(_cmdIdx + 1, _cmdItems.length - 1);
    renderCmdResults(val);
    e.preventDefault();
  } else if (e.key === 'ArrowUp') {
    _cmdIdx = Math.max(_cmdIdx - 1, -1);
    renderCmdResults(val);
    e.preventDefault();
  } else if (e.key === 'Enter') {
    if (_cmdIdx < 0 && _cmdItems.length) _cmdIdx = 0;     // Enter alone runs the first result (QA 2, Q2-L7)
    if (_cmdIdx >= 0 && _cmdItems[_cmdIdx]) execCmdItem(_cmdIdx);
    e.preventDefault();
  }
}

/* ═══════════════════════════════════════════════════════
   AUTO-SAVE DRAFT
═══════════════════════════════════════════════════════ */
var _autoSaveT = null;
var _autoSaveDirty = false;

// returns true when a draft was written. An estimate that belongs to another company is never written into this company's slot.
function autoSaveNow() {
  if (!BLD || !BLD.boms || !BLD.boms.some(function(b){ return (b.items||[]).length > 0; }) || !_bldDirty()) return false;
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) return false;
  try {
    localStorage.setItem(_ckey('draft'), JSON.stringify({bld: BLD, ts: new Date().toISOString()}));
    var dot = document.getElementById('autosave-dot');
    if (dot) { dot.className = 'saved'; setTimeout(function(){ dot.className=''; }, 2000); }
    _autoSaveDirty = false;
    return true;
  } catch(e) { console.error('autoSave failed:', e); return false; }
}
function autoSaveSchedule() {
  if (typeof PAGE !== 'undefined' && PAGE !== 'build') return;
  _autoSaveDirty = true;
  var dot = document.getElementById('autosave-dot');
  if (dot) dot.className = 'saving';
  clearTimeout(_autoSaveT);
  _autoSaveT = setTimeout(autoSaveNow, 3000);
}
function autoSaveClear() {
  clearTimeout(_autoSaveT); _autoSaveDirty = false;      // a pending autosave of the discarded estimate must not fire later
  try { localStorage.removeItem(_ckey('draft')); } catch(e) {}
  var dot = document.getElementById('autosave-dot');
  if (dot) dot.className = '';
}
// "Unsaved draft found" dialog: shown once per page load, only when an autosaved draft is newer than the
// last save of the same quote and holds real work. (The old prompt used the removed #toast element.)
var _draftChecked = false;
function checkDraftRestore() {
  if (_draftChecked) return;
  if (!CURRENT_USER) return;            // login screen is showing; _completeLogin calls this again
  _draftChecked = true;
  try {
    var raw = localStorage.getItem(_ckey('draft'));
    if (!raw) return;
    var d = Safe.parseJSON(raw, null);
    var hasItems = d && d.bld && Array.isArray(d.bld.boms) && d.bld.boms.some(function(b){ return (b.items||[]).length > 0; });
    if (!hasItems) { autoSaveClear(); return; }
    var dt = new Date(d.ts);
    if (isNaN(dt)) { autoSaveClear(); return; }
    // newer than the last save? (a draft of a quote that was saved afterwards is stale)
    var saved = d.bld._origId ? _byId(DB.quotes, d.bld._origId) : null;
    if (saved && String(saved.updatedAt || saved.savedAt || '') >= String(d.ts)) { autoSaveClear(); return; }
    if (_bldDirty()) return;             // the user already started something new
    var mins = Math.round((Date.now() - dt.getTime()) / 60000);
    var label;
    if (mins < 1)         label = 'just now';
    else if (mins < 60)   label = mins + ' min ago';
    else if (mins < 1440) label = Math.round(mins/60) + ' h ago';
    else if (mins < 10080)label = Math.round(mins/1440) + ' days ago';
    else                  label = Math.round(mins/10080) + ' weeks ago';
    var nItems = d.bld.boms.reduce(function(n,b){ return n + (b.items||[]).length; }, 0);
    openMo('Unsaved draft found',
      '<div style="font-size:13.5px;line-height:1.6">An estimate you were working on was not saved ('+esc(label)+').<br>'+
      '<b>'+esc(d.bld.qno||'—')+'</b>'+(d.bld.customer?' \u2014 '+esc(d.bld.customer):'')+' \u00b7 '+Safe.num(d.bld.boms.length,0)+' BOM'+(d.bld.boms.length!==1?'s':'')+', '+Safe.num(nItems,0)+' item'+(nItems!==1?'s':'')+'.<br>'+
      '<span class="tx-m">Restore it, or discard it and start fresh.</span></div>', null);
    _moFooter('<button class="sm" onclick="discardDraft()">Discard</button><button class="bA" onclick="restoreDraft()">Restore draft</button>');
  } catch(e) { console.warn('draft check failed:', e.message); }
}
function restoreDraft() {
  try {
    var raw = localStorage.getItem(_ckey('draft'));
    if (!raw) { closeMo(); return; }
    var d = Safe.parseJSON(raw, null);
    if (!d || !d.bld || typeof d.bld !== 'object' || !Array.isArray(d.bld.boms)) { closeMo(); return; }
    if (!_confirmDiscardBld('restore the saved draft')) return;   // (clears the autosave slot of the estimate that was discarded)
    closeMo();
    undoReset();
    BLD = Safe.clean(d.bld);             // plain data copy without __proto__ / constructor / prototype keys
    BLD._cid = CURRENT_COMPANY_ID;       // the draft slot is per company, so this is its company
    _bldBase = null;                     // restored work counts as unsaved changes
    autoSaveNow();                       // the restored estimate keeps its own draft slot until it is saved
    go('build');
    toast('Draft restored');
  } catch(e) { toast('Could not restore draft', 'error'); }
}
function discardDraft() {
  autoSaveClear();
  closeMo();
  toast('Draft discarded');
}

/* ═══════════════════════════════════════════════════════
   QUOTE NOTES
═══════════════════════════════════════════════════════ */
var _notesQid = null;

function openNotes(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  _notesQid = q.id;
  q.notes = q.notes || [];
  var pan = document.getElementById('qnotes-pan');
  if (!pan) return;
  pan.classList.add('open');
  renderNotes(q);
}
function closeNotes() {
  var pan = document.getElementById('qnotes-pan');
  if (pan) pan.classList.remove('open');
  _notesQid = null;
}
function renderNotes(q) {
  var body = document.getElementById('qnotes-body');
  if (!body) return;
  var title = document.getElementById('qnotes-title');
  if (title) title.textContent = q.qno + ' — Notes';
  var notes = q.notes || [];
  if (!notes.length) {
    body.innerHTML = '<div style="padding:20px;text-align:center;color:var(--t3);font-size:12.5px">No notes yet.<br>Add the first note below.</div>';
    return;
  }
  body.innerHTML = notes.map(function(n, i) {
    return '<div class="note-item" style="position:relative">' +
      '<div style="padding-right:22px">' + esc(n.text) + '</div>' +
      '<div class="note-ts">' + esc(n.author||'You') + ' · ' + new Date(n.ts).toLocaleString('en-IN', {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) + '</div>' +
      '<button onclick="deleteNote('+i+')" title="Delete" style="position:absolute;top:6px;right:6px;background:none;border:none;cursor:pointer;color:var(--t3);font-size:14px;line-height:1;padding:2px">×</button>' +
    '</div>';
  }).join('');
}
function deleteNote(idx) {
  if(!_notesQid) return;
  var q=_byId(DB.quotes,_notesQid);
  if(!q||!q.notes) return;
  q.notes.splice(idx,1);
  q.updatedAt=_nowIso();
  persistDB();
  renderNotes(q);
}
function addNote() {
  var ta = document.getElementById('note-text');
  if (!ta || !ta.value.trim() || !_notesQid) return;
  var q = _byId(DB.quotes,_notesQid);
  if (!q) return;
  q.notes = q.notes || [];
  q.notes.unshift({text: ta.value.trim(), ts: new Date().toISOString(), author: _userName()});
  q.updatedAt = _nowIso();
  ta.value = '';
  persistDB();
  renderNotes(q);
  log('Note added to ' + q.qno);
}

/* ═══════════════════════════════════════════════════════
   MARGIN OPTIMIZER
═══════════════════════════════════════════════════════ */
function showMarginOptimizer() {
  if (!_userCan('view_cost')) { toast('\u26a0 Markup is set by admin or manager'); return; }
  if (!BLD || !BLD.boms || !BLD.boms.length) { toast(' No BOM loaded'); return; }
  var all = calcAllBoms() || {totalCost:0, totalSell:0};
  var cost = all.totalCost || 1;
  var presets = [15, 20, 25, 30, 35, 40];

  function calcSell(m) { return Math.round(cost * (1 + m/100)); }
  function calcMargin(s) { return Math.round((s-cost)/cost*100*10)/10; }

  var body =
    '<div style="margin-bottom:16px">' +
      '<div style="font-size:12px;color:var(--t2);margin-bottom:4px">Cost Base: <span class="amt" style="font-weight:700;color:var(--t0)">₹'+fmt(cost)+'</span></div>' +
      '<div style="font-size:12px;color:var(--t2)">Current Markup: <span class="amt" style="font-weight:700;color:var(--A)" id="mo-cur-m">'+Safe.num(BLD.margin,0)+'%</span>  ₹<span class="amt" id="mo-cur-s">'+fmt(calcSell(BLD.margin))+'</span></div>' +
    '</div>' +
    '<div style="margin-bottom:16px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
        '<label class="lbl">Target Markup % (on cost)</label>' +
        '<span class="amt m-badge good" id="mo-pct">'+Safe.num(BLD.margin,0)+'%</span>' +
      '</div>' +
      '<input type="range" min="5" max="60" step="0.5" value="'+Safe.num(BLD.margin,0)+'" id="mo-slider" style="width:100%;accent-color:var(--A)" oninput="updateMO(this.value)">' +
      '<div style="display:flex;justify-content:space-between;font-size:10px;color:var(--t3);margin-top:2px"><span>5%</span><span>60%</span></div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">' +
    presets.map(function(p) {
      return '<button class="sm" onclick="document.getElementById(\'mo-slider\').value='+Safe.num(p,0)+';updateMO('+Safe.num(p,0)+')" style="flex:1">'+Safe.num(p,0)+'%</button>';
    }).join('') +
    '</div>' +
    '<div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r2);padding:12px">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:6px">' +
        '<span class="tx-sm" style="color:var(--t2)">Sell Price</span>' +
        '<span class="amt fw7" id="mo-sell-v" style="color:var(--T)">₹'+fmt(calcSell(BLD.margin))+'</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:6px">' +
        '<span class="tx-sm" style="color:var(--t2)">Gross Profit</span>' +
        '<span class="amt fw7" id="mo-profit" style="color:var(--G)">₹'+fmt(calcSell(BLD.margin)-cost)+'</span>' +
      '</div>' +
      '<div style="height:6px;background:var(--s3);border-radius:3px;overflow:hidden;margin-top:8px">' +
        '<div id="mo-bar" style="height:100%;background:linear-gradient(90deg,var(--A),var(--G));border-radius:3px;width:'+Safe.num(Math.min(BLD.margin/60*100,100),0)+'%;transition:width .2s"></div>' +
      '</div>' +
    '</div>';

  openMo(' Markup Optimizer', body, function() {
    var sl = document.getElementById('mo-slider');
    if (sl) {
      bldSnap('Set markup via optimizer');
      BLD.margin = parseFloat(sl.value);
      updSum();
      // Update the visible margin range if on step 2/3
      var rng = document.getElementById('mg-rng');
      if (rng) { rng.value = BLD.margin; var mgv = document.getElementById('mg-val'); if(mgv) mgv.textContent = BLD.margin+'%'; }
      var rng3 = document.getElementById('mg-rng'); // step 3 same id
      log('Markup set to ' + BLD.margin + '%');
      toast(' Markup set to ' + BLD.margin + '% · Save to keep');
    }
  });
  setTimeout(function(){
    var mb = document.querySelector('.mo-bx');
    if(mb) mb.style.maxWidth = '420px';
    var mf = document.getElementById('mo-f');
    if(mf) mf.innerHTML = '<button class="sm" onclick="closeMo()">Cancel</button><button class="bA" onclick="moOk()">Apply Markup</button>';
  }, 30);
}

function updateMO(val) {
  val = parseFloat(val);
  var all = calcAllBoms() || {totalCost:0};
  var cost = all.totalCost || 1;
  var sell = Math.round(cost * (1 + val/100));
  var profit = sell - cost;
  var pctEl  = document.getElementById('mo-pct');
  var sellEl = document.getElementById('mo-sell-v');
  var profEl = document.getElementById('mo-profit');
  var barEl  = document.getElementById('mo-bar');
  if (pctEl)  pctEl.textContent  = val + '%';
  if (sellEl) sellEl.textContent = '₹' + fmt(sell);
  if (profEl) profEl.textContent = '₹' + fmt(profit);
  if (barEl)  barEl.style.width  = Math.min(val/60*100, 100) + '%';
  // Badge color
  if (pctEl) {
    pctEl.className = 'amt m-badge ' + (val >= 30 ? 'good' : val >= 20 ? 'ok' : 'low');
  }
}

function cloneQuote(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  if (!newQuote()) return;     // fresh number, today's date, nothing carried over except the content
  var cp = function(o){ return JSON.parse(JSON.stringify(o)); };
  BLD.customer  = q.customer || '';
  if (q.customerId != null && q.customerId !== '') { BLD.customerId = q.customerId; BLD.customerName0 = q.customer || ''; }
  BLD.project   = q.project  || '';
  BLD.site      = q.site     || '';
  BLD.title     = q.title    || '';
  BLD.margin    = numOr(q.margin, coMarkupDefault());
  BLD.freight   = Math.max(0, numOr(q.freight, 0));
  BLD.other     = Math.max(0, numOr(q.other, 0));
  BLD.gst       = !!q.gst;
  BLD.gstRate   = coGstRate();      // a clone is a NEW quote: it takes today's company GST rate; the original keeps its own (QA 1, Q1-6)
  BLD.discount  = Math.max(0, numOr(q.discount, 0));
  BLD.discType  = q.discType==='amount' ? 'amount' : 'percent';
  BLD.terms     = q.terms    || BLD.terms;
  BLD.delivery  = q.delivery || BLD.delivery;
  BLD.validity  = q.validity || BLD.validity;
  BLD.boms       = cp((q.boms && q.boms.length) ? q.boms : [Object.assign(newBomEntry(q.title), {items: cp(q.items||[]), margin: q.margin})]);
  BLD.boms.forEach(function(b){ b.id = uid(); b.specs = b.specs||''; b.qty = (+b.qty>=1)?Math.round(+b.qty):1; b.items = (b.items||[]).map(function(it){ return Object.assign({}, it, {id: uid()}); }); });
  BLD.activeBom  = 0;
  BLD.step       = (BLD.boms.length > 0) ? 2 : 1;
  undoReset();
  go('build');
  log('Cloned '+q.qno+' → '+BLD.qno);
  toast('Cloned '+q.qno+' → '+BLD.qno+' (not saved yet; rates copied from the saved quote, use Refresh prices to re-read the Price Matrix)', 5000);
}

/* ── DYNAMIC UI ENHANCER ─────────────────────────────────────── */
(function () {
  'use strict';

  /* ── 2. KPI number counter animation ───────────────────────── */
  function animateNum(el) {
    var raw = el.textContent.trim();
    var isRs = raw.startsWith('₹');
    var num = parseFloat(raw.replace(/[₹,]/g, ''));
    if (!num || num < 2 || !isFinite(num)) return;
    var dur = 600, t0 = null, pfx = isRs ? '₹' : '';
    el.textContent = pfx + '0';
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var v = Math.round(num * (1 - Math.pow(1 - p, 3)));
      el.textContent = pfx + (num >= 1000 ? v.toLocaleString('en-IN') : v);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = raw;
    }
    requestAnimationFrame(step);
  }

  /* ── 3. Observe #cnt for new KPI values ─────────────────────── */
  var cnt = document.getElementById('cnt');
  if (cnt && window.MutationObserver) {
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          var els = node.querySelectorAll ? node.querySelectorAll('.kpi-v') : [];
          Array.prototype.forEach.call(els, function (el) {
            setTimeout(function () { animateNum(el); }, 90);
          });
        });
      });
    }).observe(cnt, { childList: true, subtree: false });
  }

  /* ── 5. Sidebar nav item hover: subtle translateX ───────────── */
  document.querySelectorAll('.sni,.ni').forEach(function (el) {
    el.addEventListener('mouseenter', function () {
      if (!this.classList.contains('on')) this.style.transform = 'translateX(2px)';
    });
    el.addEventListener('mouseleave', function () {
      this.style.transform = '';
    });
  });

})();




/* ══════════════════════════════════════════════════════════════
   UNDO / REDO ENGINE  —  BLD snapshot stack
   Max 50 snapshots. Only active in PAGE === 'build'.
══════════════════════════════════════════════════════════════ */


/* ══ Undo / Redo helpers ════════════════════════════════════════ */
function undoReset() {
  _undoStack = [];
  _redoStack = [];
  _refreshUndoUI();
}

function _refreshUndoUI() {
  var ug = document.getElementById('undoBtn');
  var rg = document.getElementById('redoBtn');
  if (ug) {
    ug.disabled = !_undoStack.length;
    ug.setAttribute('data-tip', _undoStack.length
      ? 'Undo: ' + _undoStack[_undoStack.length-1].label + ' (' + _undoStack.length + ')'
      : 'Nothing to undo');
  }
  if (rg) {
    rg.disabled = !_redoStack.length;
    rg.setAttribute('data-tip', _redoStack.length
      ? 'Redo: ' + _redoStack[_redoStack.length-1].label + ' (' + _redoStack.length + ')'
      : 'Nothing to redo');
  }
}

var _undoStack = [];
var _redoStack = [];
var _snapDebounce = null;
var _undoLabels  = [];  // human-readable labels per snapshot

/* Deep-clone BLD into undo stack */
function bldSnap(label) {
  if (!BLD) return;
  try {
    var snap = JSON.parse(JSON.stringify(BLD));
    _undoStack.push({ bld: snap, label: label || 'Edit' });
    if (_undoStack.length > 50) _undoStack.shift();
    _redoStack = [];                 // clear redo on new action
    _refreshUndoUI();
    if (typeof autoSaveSchedule === 'function') autoSaveSchedule();   // keep the autosaved draft current
  } catch(e) {}
}

/* Debounced snap for continuous inputs (rate, qty typing) */
function bldSnapDebounced(label, delayMs) {
  clearTimeout(_snapDebounce);
  _snapDebounce = setTimeout(function(){ bldSnap(label); }, delayMs || 600);
}

/* Undo — restore previous BLD state */
function bldUndo() {
  if (!_undoStack.length) { toast('Nothing to undo'); return; }
  try {
    var cur  = JSON.parse(JSON.stringify(BLD));
    var prev = _undoStack.pop();
    _redoStack.push({ bld: cur, label: prev.label });
    BLD = prev.bld;
    go('build');
    toast('\u21b6 Undo: ' + prev.label, 1800);
    _refreshUndoUI();
  } catch(e) { toast('\u26a0 Undo failed'); }
}

/* Redo — reapply undone state */
function bldRedo() {
  if (!_redoStack.length) { toast('Nothing to redo'); return; }
  try {
    var cur  = JSON.parse(JSON.stringify(BLD));
    var next = _redoStack.pop();
    _undoStack.push({ bld: cur, label: next.label });
    BLD = next.bld;
    go('build');
    toast('\u21b7 Redo: ' + next.label, 1800);
    _refreshUndoUI();
  } catch(e) { toast('\u26a0 Redo failed'); }
}


try{if(typeof _emsInit==='function')_emsInit();}catch(e){}



