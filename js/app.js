'use strict';
// ── SVG ICON SYSTEM ─────────────────────────────────────────────────────────
var _ICONS = {"grid": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><rect x=\"2\" y=\"2\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"12\" y=\"2\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"2\" y=\"12\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"12\" y=\"12\" width=\"6\" height=\"6\" rx=\"1\"/></svg>", "dashboard": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 10a8 8 0 1 1 16 0\" stroke-linecap=\"round\"/><path d=\"M10 10 7 7\" stroke-linecap=\"round\"/><circle cx=\"10\" cy=\"10\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/></svg>", "plus": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M10 3v14M3 10h14\"/></svg>", "doc": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 2h7l4 4v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/><path d=\"M12 2v4h4M7 10h6M7 13h4\" stroke-linecap=\"round\"/></svg>", "people": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"7.5\" cy=\"6\" r=\"2.5\"/><path d=\"M2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5\" stroke-linecap=\"round\"/><circle cx=\"14.5\" cy=\"6\" r=\"2\" opacity=\".6\"/><path d=\"M14.5 11c2.5.3 4 2 4 4.5\" stroke-linecap=\"round\" opacity=\".6\"/></svg>", "receipt": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M4 2h12v16l-2-1.5L12 18l-2-1.5L8 18l-2-1.5L4 18z\" stroke-linejoin=\"round\"/><path d=\"M7 7h6M7 10h6M7 13h4\" stroke-linecap=\"round\"/></svg>", "cart": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M1 1h2l2.5 9h9l2-6H6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"8\" cy=\"16.5\" r=\"1.5\"/><circle cx=\"15\" cy=\"16.5\" r=\"1.5\"/></svg>", "person": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"6\" r=\"3.5\"/><path d=\"M3 18c0-3.9 3.1-7 7-7s7 3.1 7 7\" stroke-linecap=\"round\"/></svg>", "building": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"3\" y=\"3\" width=\"14\" height=\"15\" rx=\"1\"/><path d=\"M8 18v-5h4v5M7 7h2M11 7h2M7 11h2M11 11h2\" stroke-linecap=\"round\"/></svg>", "tag": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M2 2h6l9 9a2 2 0 0 1 0 2.83l-3.17 3.17a2 2 0 0 1-2.83 0L2 8z\" stroke-linejoin=\"round\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/></svg>", "cube": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L18 6v8L10 18 2 14V6z\" stroke-linejoin=\"round\"/><path d=\"M10 2v16M2 6l8 4 8-4\" stroke-linecap=\"round\"/></svg>", "list": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 5h14M3 10h14M3 15h10\"/></svg>", "gear": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"2.5\"/><path d=\"M10 1v3M10 16v3M1 10h3M16 10h3M3.2 3.2l2.1 2.1M14.7 14.7l2.1 2.1M3.2 16.8l2.1-2.1M14.7 5.3l2.1-2.1\" stroke-linecap=\"round\"/></svg>", "moon": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M17 13A7 7 0 0 1 7 3a7.5 7.5 0 1 0 10 10z\" stroke-linejoin=\"round\"/></svg>", "sun": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"3.5\"/><path d=\"M10 1v2.5M10 16.5V19M1 10h2.5M16.5 10H19M3.2 3.2l1.8 1.8M15 15l1.8 1.8M3.2 16.8l1.8-1.8M15 5l1.8-1.8\" stroke-linecap=\"round\"/></svg>", "bookmark": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 2h10a1 1 0 0 1 1 1v14l-6-3-6 3V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/></svg>", "clock": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M10 6v4l2.5 2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "search": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"8.5\" cy=\"8.5\" r=\"5.5\"/><path d=\"M13.5 13.5L18 18\" stroke-linecap=\"round\"/></svg>", "command": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M6 6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z\"/><path d=\"M4 10a2 2 0 1 1 2-2M16 10a2 2 0 1 0-2-2M4 10a2 2 0 1 0 2 2M16 10a2 2 0 1 1-2 2\" stroke-linecap=\"round\"/></svg>", "close": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M4 4l12 12M16 4L4 16\"/></svg>", "chevdown": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M4 7l6 6 6-6\"/></svg>", "chevright": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M7 4l6 6-6 6\"/></svg>", "chevleft": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M13 4L7 10l6 6\"/></svg>", "menu": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 5h16M2 10h16M2 15h16\"/></svg>", "collapse": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 5h16M2 10h10M2 15h16\"/></svg>", "check": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M3 10l5 5 9-9\"/></svg>", "download": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M10 3v10M6 9l4 4 4-4M3 16h14\"/></svg>", "upload": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M10 13V3M6 7l4-4 4 4M3 16h14\"/></svg>", "print": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M5 7V3h10v4\" stroke-linejoin=\"round\"/><path d=\"M5 13H2V8h16v5h-3\" stroke-linejoin=\"round\"/><path d=\"M5 13h10v4H5z\" stroke-linejoin=\"round\"/><circle cx=\"15\" cy=\"10.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/></svg>", "share": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"4\" cy=\"10\" r=\"2.5\"/><circle cx=\"16\" cy=\"4\" r=\"2.5\"/><circle cx=\"16\" cy=\"16\" r=\"2.5\"/><path d=\"M6 9l8-4M6 11l8 4\" stroke-linecap=\"round\"/></svg>", "edit": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 17l4-1 9-9a2 2 0 0 0-3-3L4 13z\" stroke-linejoin=\"round\"/></svg>", "trash": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 6h14M8 6V3h4v3M6 6l1 11h6l1-11\" stroke-linejoin=\"round\"/></svg>", "copy": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"7\" y=\"7\" width=\"10\" height=\"11\" rx=\"1\"/><path d=\"M3 13V3h10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "eye": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M1 10s3-7 9-7 9 7 9 7-3 7-9 7-9-7-9-7z\" stroke-linejoin=\"round\"/><circle cx=\"10\" cy=\"10\" r=\"2.5\"/></svg>", "star": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2l2.4 5H18l-4.5 3.3 1.7 5.2L10 12l-5.2 3.5 1.7-5.2L2 7h5.6z\" stroke-linejoin=\"round\"/></svg>", "warning": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L1 17h18z\" stroke-linejoin=\"round\"/><path d=\"M10 8v4M10 14.5v1\" stroke-linecap=\"round\"/></svg>", "info": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M10 9v5M10 6.5v.5\" stroke-linecap=\"round\"/></svg>", "logout": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M13 10H3M10 6l4 4-4 4\"/><path d=\"M8 4H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4\" stroke-linejoin=\"round\"/></svg>", "refresh": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 10a8 8 0 0 1 13.7-5.7L18 7M18 10a8 8 0 0 1-13.7 5.7L2 13M2 7h4M14 13h4\"/></svg>", "activity": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M1 10h3l2-7 3 14 3-10 2 3h5\"/></svg>", "help": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"8\"/><path d=\"M7.5 7.5a2.5 2.5 0 0 1 5 0c0 2-2.5 2.5-2.5 4\" stroke-linecap=\"round\"/><path d=\"M10 15v.5\" stroke-linecap=\"round\"/></svg>", "note": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M3 3h14v10l-4 4H3z\" stroke-linejoin=\"round\"/><path d=\"M7 8h6M7 11h4\" stroke-linecap=\"round\"/></svg>", "chart": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 17h16M5 17V9M9 17V5M13 17v-7M17 17v-3\"/></svg>", "filter": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M2 4h16l-6 7v5l-4-2V11z\"/></svg>", "sort": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 5h14M3 10h10M3 15h6\"/></svg>", "switch": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M4 7h12M4 7l3-3M4 7l3 3M16 13H4M16 13l-3-3M16 13l-3 3\"/></svg>", "key": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"7\" cy=\"8\" r=\"4\"/><path d=\"M10.5 10.5l7 7M14 14l2-2\" stroke-linecap=\"round\"/></svg>", "lock": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"4\" y=\"9\" width=\"12\" height=\"9\" rx=\"1\"/><path d=\"M7 9V6a3 3 0 0 1 6 0v3\" stroke-linecap=\"round\"/></svg>", "attach": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M16.5 9.5l-7 7A5 5 0 0 1 2.5 9.5l8.5-8.5A3 3 0 0 1 15 5.1l-7 7A1 1 0 0 1 6.6 10.7l6-6\"/></svg>", "rupee": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M6 4h8M6 8h8M6 8c0 4 8 8 8 8M6 8l7 8\"/></svg>", "percent": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><circle cx=\"6\" cy=\"6\" r=\"2.5\"/><circle cx=\"14\" cy=\"14\" r=\"2.5\"/><path d=\"M4 16L16 4\"/></svg>", "box": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M10 2L18 6v8L10 18 2 14V6z\" stroke-linejoin=\"round\"/><path d=\"M10 2v16M2 6l8 4 8-4\" stroke-linecap=\"round\"/></svg>", "template": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"2\" width=\"16\" height=\"4\" rx=\"1\"/><rect x=\"2\" y=\"10\" width=\"7\" height=\"8\" rx=\"1\"/><rect x=\"11\" y=\"10\" width=\"7\" height=\"4\" rx=\"1\"/></svg>", "kanban": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"1\" y=\"2\" width=\"5\" height=\"14\" rx=\"1\"/><rect x=\"8\" y=\"2\" width=\"5\" height=\"9\" rx=\"1\"/><rect x=\"15\" y=\"2\" width=\"4\" height=\"11\" rx=\"1\"/></svg>", "undo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 8H13a5 5 0 0 1 0 10H7\"/><path d=\"M3 8l3-3M3 8l3 3\"/></svg>", "redo": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M17 8H7a5 5 0 0 0 0 10h6\"/><path d=\"M17 8l-3-3M17 8l-3 3\"/></svg>", "save": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M4 2h10l4 4v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z\" stroke-linejoin=\"round\"/><rect x=\"7\" y=\"2\" width=\"6\" height=\"5\" rx=\".5\"/><rect x=\"4\" y=\"12\" width=\"12\" height=\"6\" rx=\"1\"/></svg>", "solar": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><circle cx=\"10\" cy=\"10\" r=\"3.5\"/><path d=\"M10 1v2M10 17v2M1 10h2M17 10h2M3.3 3.3l1.4 1.4M15.3 15.3l1.4 1.4M3.3 16.7l1.4-1.4M15.3 4.7l1.4-1.4\" stroke-linecap=\"round\"/></svg>", "bolt": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M11 2L4 11h6l-1 7 7-9h-6z\"/></svg>", "email": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><rect x=\"2\" y=\"4\" width=\"16\" height=\"12\" rx=\"1\"/><path d=\"M2 4l8 7 8-7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "expand": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\"><path d=\"M3 12v5h5M17 8V3h-5M3 12l6-6M17 8l-6 6\"/></svg>"};
function icon(name, cls) {
  var s = _ICONS[name];
  if (!s) return '<svg viewBox="0 0 20 20" width="16" height="16"></svg>';
  if (cls) s = s.replace('<svg ', '<svg class="' + cls + '" ');
  return s;
}
function iconBtn(name, label, onclick, cls, title) {
  cls = cls || 'sm';
  var ic = icon(name, 'btn-icon');
  var t = title ? ' title="' + title + '"' : '';
  if (label) return '<button class="' + cls + '" onclick="' + onclick + '"' + t + '>' + ic + '<span>' + label + '</span></button>';
  return '<button class="icon-btn ' + cls + '" onclick="' + onclick + '"' + t + '>' + ic + '</button>';
}

function showHelp(e){ toggleHelp(e); }
'use strict';


// ── COMPANIES MANAGEMENT PAGE ──────────────────────────────────────
function rManageCompanies() {
  if(!_userCan('manage_users')) return '<div class="fin"><div class="empty-state"><div class="empty-state-title">Admin access required</div></div></div>';
  var cards=COMPANIES.map(function(c){
    var isA=c.id===CURRENT_COMPANY_ID;
    var ini=(c.name||'?').split(' ').map(function(w){return w[0];}).join('').toUpperCase().slice(0,2);
    return '<div class="company-card'+(isA?' active':'')+'" data-cid="'+c.id+'">'
      +'<div class="company-avatar">'+ini+'</div>'
      +'<div style="flex:1;min-width:0">'
        +'<div class="fw7 tx-md">'+esc(c.name)+'</div>'
        +'<div style="font-size:12px;color:var(--o-text-muted);margin-top:2px">'+(c.tagline||'')+(c.gstin?' &middot; GST: '+esc(c.gstin):'')+'</div>'
      +'</div>'
      +'<div class="act-btns">'
        +(isA?'<span class="tag" style="background:var(--Alt);color:var(--A);border:1px solid var(--Amd)">Active</span>':'<button class="sm" data-cid="'+c.id+'" onclick="switchCompany(this.dataset.cid)">Switch</button>')
        +'<button class="sm" data-cid="'+c.id+'" onclick="openEditCompany(this.dataset.cid)" onclick="event.stopPropagation()">Edit</button>'
        +(COMPANIES.length>1?'<button class="sm btn-danger" style="font-size:11px" data-cid="'+c.id+'" onclick="removeCompany(this.dataset.cid)">Remove</button>':'')
      +'</div></div>';
  }).join('');
  return '<div class="fin">'
    +'<div class="flex ic jb mb4">'
      +'<div><div class="pgt">&#127962; Companies</div><div class="pgt-sub">'+COMPANIES.length+' compan'+(COMPANIES.length===1?'y':'ies')+' &middot; completely isolated data per company</div></div>'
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
      var name=(document.getElementById('cof-name')||{}).value||'';
      if(!name.trim()){toast('Company name required','warning');return;}
      var obj={name:name.trim(),tagline:(document.getElementById('cof-tagline')||{}).value||'',address:(document.getElementById('cof-address')||{}).value||'',phone:(document.getElementById('cof-phone')||{}).value||'',email:(document.getElementById('cof-email')||{}).value||'',gstin:(document.getElementById('cof-gstin')||{}).value||'',website:(document.getElementById('cof-web')||{}).value||'',quotePrefx:(document.getElementById('cof-qpfx')||{}).value||'Q'};
      if(c){Object.assign(c,obj);if(c.id===CURRENT_COMPANY_ID)Object.assign(CO,obj);}
      else{var id='c'+(Date.now()%100000);COMPANIES.push(Object.assign({id:id,logoData:''},obj));}
      _saveCompanies(); closeMo(); go('companies'); toast('Company saved.','success');
    }
  );
}
// ── THEME PICKER ────────────────────────────────────────────────────
function rThemePicker() {
  var themes=[{id:'',name:'Odoo',color:'#714B67'},{id:'solar',name:'Solar',color:'#C26A0A'},{id:'dark',name:'Dark',color:'#262A36'},{id:'ocean',name:'Ocean',color:'#0b6960'},{id:'midnight',name:'Midnight',color:'#1848a0'},{id:'rose',name:'Rose',color:'#be185d'},{id:'forest',name:'Forest',color:'#166534'},{id:'slate',name:'Slate',color:'#475569'},{id:'ruby',name:'Ruby',color:'#b91c1c'}];
  var cur=document.documentElement.getAttribute('data-theme')||'';
  return '<div class="appl-section"><span class="appl-group">Colour Theme</span>'
    +'<div style="display:flex;flex-wrap:wrap;gap:10px;padding:12px 16px">'
    +themes.map(function(t){var a=cur===t.id;return '<div data-th-id="'+t.id+'" onclick="setTh(this.dataset.thId)" style="cursor:pointer;border:2px solid '+(a?'var(--A)':'var(--o-border)')+';border-radius:4px;padding:8px 10px;background:'+(a?'var(--Alt)':'#fff')+';transition:all .15s;min-width:72px;text-align:center"><div style="width:24px;height:24px;border-radius:50%;background:'+t.color+';margin:0 auto 4px"></div><div style="font-size:11.5px;font-weight:600">'+t.name+'</div></div>';}).join('')
    +'</div></div>';
}

// ── MULTI-COMPANY + MULTI-USER SYSTEM ─────────────────────────────
var COMPANIES = [];
var USERS     = [];
var CURRENT_COMPANY_ID = '';
var CURRENT_USER       = null;

function _ckey(key) {
  return CURRENT_COMPANY_ID ? ('ms_c'+CURRENT_COMPANY_ID+'_'+key) : ('ms_'+key);
}
function _saveCompanies() {
  try { localStorage.setItem('ms_companies', JSON.stringify(COMPANIES)); } catch(e){}
}
function _loadCompanies() {
  try {
    var raw = localStorage.getItem('ms_companies');
    if (raw) COMPANIES = JSON.parse(raw);
    if (!COMPANIES.length) {
      COMPANIES = [{id:'c1',name:CO.name||'MY SOLAR',tagline:CO.tagline||'',address:CO.address||'',phone:CO.phone||'',email:CO.email||'',gstin:CO.gstin||'',logoData:CO.logoData||''}];
      _saveCompanies();
    }
    if (!CURRENT_COMPANY_ID) CURRENT_COMPANY_ID = COMPANIES[0].id;
  } catch(e) { COMPANIES=[{id:'c1',name:'MY SOLAR',tagline:''}]; CURRENT_COMPANY_ID='c1'; }
}
function _saveUsers() {
  try { localStorage.setItem('ms_users', JSON.stringify(USERS)); } catch(e){}
}
function _loadUsers() {
  try {
    var raw = localStorage.getItem('ms_users');
    if (raw) USERS = JSON.parse(raw);
    if (!USERS.length) {
      USERS = [{id:'u1',name:'Admin',role:'admin',pin:'1234',companyIds:['c1'],avatar:'A',color:'#714B67'}];
      _saveUsers();
    }
  } catch(e) { USERS=[{id:'u1',name:'Admin',role:'admin',pin:'1234',companyIds:['c1'],avatar:'A',color:'#714B67'}]; }
}
function toggleSidebar(){
  var s=document.getElementById("side");if(!s)return;
  s.classList.toggle("collapsed");
  try{localStorage.setItem("ms_sidebar_collapsed",s.classList.contains("collapsed")?"1":"0");}catch(e){}
}
function _restoreSidebarState(){
  try{var c=localStorage.getItem("ms_sidebar_collapsed");if(c==="1"){var s=document.getElementById("side");if(s)s.classList.add("collapsed");}}catch(e){}
}
function switchCompany(cid) {
  if (cid===CURRENT_COMPANY_ID) { closeCompanyDropdown(); return; }
  persistDB(); persistCO();
  CURRENT_COMPANY_ID = cid;
  try { localStorage.setItem('ms_last_company',cid); } catch(e){}
  loadCoFromCompany(cid); restoreDB(); go('dash'); closeCompanyDropdown();
  var cn=(COMPANIES.find(function(c){return c.id===cid;})||{}).name||cid;
  toast('Switched to: '+cn, 2000);
}
function loadCoFromCompany(cid) {
  var c=COMPANIES.find(function(c){return c.id===cid;})||{};
  CO.name=c.name||'Company'; CO.tagline=c.tagline||''; CO.address=c.address||'';
  CO.phone=c.phone||''; CO.email=c.email||''; CO.gstin=c.gstin||''; CO.logoData=c.logoData||'';
  try { var cco=localStorage.getItem(_ckey('co')); if(cco){var sv=JSON.parse(cco);Object.keys(sv).forEach(function(k){CO[k]=sv[k];});} } catch(e){}
  try { var clo=localStorage.getItem(_ckey('co_logo')); if(clo) CO.logoData=clo; } catch(e){}
}
function persistCO() {
  try { localStorage.setItem(_ckey('co'),JSON.stringify(CO)); } catch(e){}
  if(CO.logoData){try{localStorage.setItem(_ckey('co_logo'),CO.logoData);}catch(e){}}
}
function addCompany(name,tagline) {
  var id='c'+(Date.now()%100000);
  var c={id:id,name:name||'New Company',tagline:tagline||'',address:'',phone:'',email:'',gstin:'',logoData:''};
  COMPANIES.push(c); _saveCompanies(); return c;
}
function removeCompany(cid) {
  if(COMPANIES.length<=1){toast('Cannot remove last company.','warning');return;}
  COMPANIES=COMPANIES.filter(function(c){return c.id!==cid;}); _saveCompanies();
  if(CURRENT_COMPANY_ID===cid) switchCompany(COMPANIES[0].id);
}
function closeCompanyDropdown() { var d=document.getElementById('co-dd'); if(d) d.style.display='none'; }
function toggleCompanyDropdown() {
  var d=document.getElementById('co-dd'); if(!d) return;
  var vis=d.style.display==='block'; d.style.display=vis?'none':'block';
  if(!vis){setTimeout(function(){document.addEventListener('click',function _cdd(){d.style.display='none';document.removeEventListener('click',_cdd);},{once:true});},10);}
}
function _saveSession() { try{localStorage.setItem('ms_session',JSON.stringify({uid:(CURRENT_USER||{}).id,cid:CURRENT_COMPANY_ID}));}catch(e){} }
function _loadSession() {
  try { var lc=localStorage.getItem('ms_last_company'); if(lc) CURRENT_COMPANY_ID=lc; } catch(e){}
  try {
    var raw=localStorage.getItem('ms_session'); if(!raw) return;
    var s=JSON.parse(raw);
    if(s.uid) CURRENT_USER=USERS.find(function(u){return u.id===s.uid;})||null;
    if(s.cid) CURRENT_COMPANY_ID=s.cid;
  } catch(e){}
}
function _userCan(action) {
  if(!CURRENT_USER) return false;
  var role=CURRENT_USER.role||'user';
  if(role==='admin') return true;
  if(role==='manager') return action!=='manage_users'&&action!=='delete_company';
  return action==='view'||action==='quote';
}
function userLogout() {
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
    +'<div class="o-login-logo"><span class="o-login-mark">'+(window.O_SOLAR_MARK||'')+'</span>'
    +'<div class="o-login-word">'+((typeof esc==='function')?esc(CO.name||'MY SOLAR'):'MY SOLAR')+'</div><div class="o-login-sub">Box Estimator 360</div></div>'
    +'<span class="o-login-lbl">Choose your account</span>'
    +'<div id="login-users"></div>'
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
function _renderLoginUsers() {
  var c=document.getElementById('login-users'); if(!c) return;
  c.innerHTML=USERS.map(function(u){
    var ini=u.name.split(' ').map(function(w){return w[0];}).join('').toUpperCase().slice(0,2);
    return '<div data-uid="'+u.id+'" class="lu-card" style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border-radius:var(--ui-r2);border:1.5px solid var(--bd2);background:var(--s1);cursor:pointer;transition:all .15s">'
      +'<div style="width:40px;height:40px;border-radius:50%;background:'+(u.color||'var(--A)')+';color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px">'+ini+'</div>'
      +'<div style="font-size:12px;font-weight:600;color:var(--t0);text-align:center">'+u.name+'</div>'
      +'<div style="font-size:10px;color:var(--t3);text-transform:uppercase">'+u.role+'</div></div>';
  }).join('');
  c.querySelectorAll('.lu-card').forEach(function(el){
    el.addEventListener('click',function(){selectLoginUser(el.dataset.uid);});
    el.addEventListener('mouseover',function(){el.style.borderColor='var(--A)';el.style.background='var(--Alt)';});
    el.addEventListener('mouseout',function(){el.style.borderColor='var(--bd2)';el.style.background='var(--s1)';});
  });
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
  CURRENT_USER=user; _saveSession();
  var allowed=user.companyIds||[COMPANIES[0].id];
  if(allowed.indexOf(CURRENT_COMPANY_ID)<0) CURRENT_COMPANY_ID=allowed[0];
  loadCoFromCompany(CURRENT_COMPANY_ID); restoreDB();
  var ls=document.getElementById('login-screen'); if(ls) ls.style.display='none';
  var app=document.getElementById('app'); if(app) app.style.display='';
  _updateHeaderUser(); go('dash');
  toast('Welcome, '+user.name, 2200, 'success');
}
function _updateHeaderCompany() { _updateHeaderUser(); }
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
}
function _companyDropdownHTML() {
  var html='';
  COMPANIES.forEach(function(c){
    var ia=c.id===CURRENT_COMPANY_ID;
    html+='<div data-cid="'+c.id+'" class="co-dd-item" style="display:flex;align-items:center;gap:10px;padding:9px 14px;cursor:pointer;background:'+(ia?'var(--Alt)':'transparent')+';color:'+(ia?'var(--A)':'var(--t0)');html+='">';
    html+='<span style="font-size:18px"></span>';
    html+='<span style="font-weight:'+(ia?700:500)+';font-size:13px">'+c.name+'</span>';
    if(ia) html+='<span style="margin-left:auto;color:var(--A);font-size:10px">&#x25CF;</span>';
    html+='</div>';
  });
  html+='<div style="border-top:1px solid var(--bd2);margin:4px 0"></div>';
  html+='<div onclick="openAddCompany()" style="display:flex;align-items:center;gap:10px;padding:9px 14px;cursor:pointer;color:var(--A);font-size:13px;font-weight:600">&#x2B; Add Company</div>';
  setTimeout(function(){
    document.querySelectorAll('.co-dd-item').forEach(function(el){
      el.addEventListener('click',function(){switchCompany(el.dataset.cid);});
      el.addEventListener('mouseover',function(){if(el.dataset.cid!==CURRENT_COMPANY_ID)el.style.background='var(--s2)';});
      el.addEventListener('mouseout',function(){if(el.dataset.cid!==CURRENT_COMPANY_ID)el.style.background='transparent';});
    });
  },10);
  return html;
}
function openAddCompany() {
  closeCompanyDropdown();
  var name=prompt('New Company Name:',''); if(!name||!name.trim()) return;
  var tagline=prompt('Tagline (optional):','');
  var c=addCompany(name.trim(),(tagline||'').trim()); _updateHeaderUser();
  if(confirm('Switch to '+c.name+' now?')) switchCompany(c.id);
}
function rManageUsers() {
  if (!_userCan('manage_users')) return '<div class="empty card p4"><div class="empty-ico">🔒</div><div class="empty-title">Admin Access Required</div><div class="empty-sub">Only users with manage_users permission can access this section.</div></div>';
  var rows = USERS.map(function(u){
    var ini = u.name.split(' ').map(function(w){return w[0]||'';}).join('').toUpperCase().slice(0,2);
    var roleColors = {Admin:'var(--A)',Manager:'var(--info)',Sales:'var(--ok)',Viewer:'var(--o-text3)'};
    var rc = roleColors[u.role]||'var(--o-text3)';
    return '<tr onclick="openEditUser(\''+u.id+'\')" style="cursor:pointer">'+
      '<td><div class="user-avatar" style="background:'+( u.color||'var(--A)')+'">'+ini+'</div></td>'+
      '<td><div class="fw7">'+esc(u.name)+'</div>'+(u.email?'<div class="tx-xs tx-m">'+esc(u.email)+'</div>':'')+
      '</td>'+
      '<td><span class="badge" style="background:'+rc+'22;color:'+rc+';border-color:'+rc+'44">'+esc(u.role)+'</span></td>'+
      '<td class="tx-sm">'+(u.companyIds||[]).map(function(cid){var cx=COMPANIES.find(function(x){return x.id===cid;});return cx?'<span class="tag">'+esc(cx.name)+'</span>':cid;}).join(' ')+'</td>'+
      '<td class="td-c"><span class="badge '+(u.pin?'badge-ok':'badge-neu')+'">'+(u.pin?'PIN Set':'No PIN')+'</span></td>'+
      '<td onclick="event.stopPropagation()" class="td-actions">'+
        '<button class="xs bG" onclick="event.stopPropagation();openEditUser(\''+u.id+'\')">Edit</button> '+
        (USERS.length>1?'<button class="xs bR" onclick="event.stopPropagation();deleteUser(\''+u.id+'\')">Del</button>':'')+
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
function _roleColor(r){return r==='admin'?'#c8700a':r==='manager'?'#1848a0':'#1a7a40';}
function openAddUser(){_openUserModal(null);}
function openEditUser(uid){var u=USERS.find(function(u){return u.id===uid;})||null;_openUserModal(u);}
function _openUserModal(u) {
  var coOpts=COMPANIES.map(function(c){var ck=(u?((u.companyIds||[]).indexOf(c.id)>=0):true)?'checked':'';return '<label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" value="'+c.id+'" '+ck+'> '+esc(c.name)+'</label>';}).join('');
  var colors=['#c8700a','#1848a0','#1a7a40','#6b21a8','#0b6960','#c42424'];
  var colorBtns=colors.map(function(c){
    var isSel=u&&u.color===c;
    return '<span class="co-btn" data-col="'+c+'" style="display:inline-block;width:22px;height:22px;border-radius:50%;background:'+c+';cursor:pointer;border:2.5px solid '+(isSel?'#000':'transparent')+'"></span>';
  }).join('');
  openMo('user-mo',u?'Edit User':'Add User',
    '<div class="mo-field-group">'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="u-name" class="finp" value="'+(u?esc(u.name):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Role</span><div class="mo-field-val"><select id="u-role" class="finp"><option value="admin"'+(u&&u.role==='admin'?' selected':'')+'>Admin — Full access</option><option value="manager"'+(u&&u.role==='manager'?' selected':'')+'>Manager — No user settings</option><option value="user"'+(u&&u.role==='user'?' selected':'')+'>User — View + Quote only</option></select></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">PIN</span><div class="mo-field-val"><input id="u-pin" class="finp" type="password" maxlength="8" placeholder="Leave blank = no PIN" value="'+(u&&u.pin?u.pin:'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Companies</span><div class="mo-field-val" style="display:flex;flex-direction:column;gap:5px">'+coOpts+'</div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Color</span><div class="mo-field-val" style="display:flex;gap:6px;align-items:center">'+colorBtns+'<input type="hidden" id="u-color" value="'+(u&&u.color?u.color:colors[0])+'"></div></div>'
    +'</div>',
    function(){
      var name=(document.getElementById('u-name')||{}).value||''; if(!name.trim()){toast('Name required','warning');return;}
      var role=(document.getElementById('u-role')||{}).value||'user';
      var pin=(document.getElementById('u-pin')||{}).value||'';
      var color=(document.getElementById('u-color')||{}).value||colors[0];
      var cIds=[]; document.querySelectorAll('#user-mo input[type=checkbox]:checked').forEach(function(cb){cIds.push(cb.value);});
      if(!cIds.length) cIds=[COMPANIES[0].id];
      if(u){u.name=name;u.role=role;u.pin=pin;u.companyIds=cIds;u.color=color;}
      else USERS.push({id:'u'+Date.now(),name:name,role:role,pin:pin,companyIds:cIds,color:color});
      _saveUsers(); closeMo(); go('users'); toast('User saved.','success');
    }
  );

  setTimeout(function(){document.querySelectorAll('.co-btn').forEach(function(el){el.addEventListener('click',function(){document.getElementById('u-color').value=el.dataset.col;el.parentNode.querySelectorAll('.co-btn').forEach(function(b){b.style.borderColor='transparent';});el.style.borderColor='#000';});});},50);}
function deleteUser(uid) {
  if(uid===((CURRENT_USER||{}).id)){toast('Cannot delete yourself.','warning');return;}
  if(!confirm('Delete this user?')) return;
  USERS=USERS.filter(function(u){return u.id!==uid;}); _saveUsers(); go('users'); toast('User deleted.');
}
var _bulkSelected=[];
function _bulkToggle(id){
  var idx=_bulkSelected.indexOf(id);
  if(idx>=0) _bulkSelected.splice(idx,1); else _bulkSelected.push(id);
  _refreshBulkBar();
  var cb=document.getElementById('bsel-'+id); if(cb) cb.checked=_bulkSelected.indexOf(id)>=0;
}
function _bulkSelectAll(){
  _bulkSelected=DB.boms.map(function(b){return b.id;}); _refreshBulkBar();
  document.querySelectorAll('.bom-sel-cb').forEach(function(cb){cb.checked=true;});
}
function _bulkClear(){
  _bulkSelected=[]; _refreshBulkBar();
  document.querySelectorAll('.bom-sel-cb').forEach(function(cb){cb.checked=false;});
}
function _refreshBulkBar(){
  var bar=document.getElementById('bulk-action-bar'); var cnt=document.getElementById('bulk-sel-count');
  if(!bar) return;
  if(_bulkSelected.length>0){bar.style.display='flex';if(cnt) cnt.textContent=_bulkSelected.length+' template'+(_bulkSelected.length!==1?'s':'')+' selected';}
  else bar.style.display='none';
}
function bulkGenerate(mode){
  if(!_bulkSelected.length){toast('Select at least one template.','warning');return;}
  var templates=_bulkSelected.map(function(id){return DB.boms.find(function(b){return b.id===id;});}).filter(Boolean);
  if(!templates.length){toast('No valid templates.','warning');return;}
  _openBulkShareModal(templates,mode);
}
function _openBulkShareModal(templates,mode){
  var custOpts=DB.customers.map(function(c){
    return '<label style="display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px;border-bottom:1px solid var(--bd2)">'
    +'<input type="checkbox" class="bc-cust-cb" value="'+c.id+'" style="accent-color:var(--A);width:15px;height:15px"> '+esc(c.name||'')+(c.firm?' \u2014 <span style="color:var(--t3)">'+esc(c.firm)+'</span>':'')+'</label>';
  }).join('')||'<div style="color:var(--t3);font-size:13px;text-align:center;padding:20px">No customers yet.</div>';
  var tmplTags=templates.map(function(t){return '<span class="tag" style="background:var(--Alt);color:var(--A)">'+esc(t.n)+'</span>';}).join('');
  var html='<div class="mo-field-group" style="margin-bottom:12px">'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Mode</span><div class="mo-field-val">'
    +'<div style="display:flex;gap:8px">'
    +'<button id="bmode-bp" class="sm'+(mode==='bom_price'?' on':'')+'" data-mode="bom_price">BOM + Price</button>'
    +'<button id="bmode-po" class="sm'+(mode==='price_only'?' on':'')+'" data-mode="price_only">Price Only</button>'
    +'<input type="hidden" id="bmode" value="'+mode+'"></div></div></div></div>'
    +'<div class="tx-sm" style="font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">'+templates.length+' Templates:</div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px">'+tmplTags+'</div>'
    +'<div class="tx-sm" style="font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Send To:</div>'
    +'<div style="max-height:200px;overflow-y:auto;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:8px 12px;background:var(--s1)">'
    +'<label style="display:flex;align-items:center;gap:8px;padding:6px 0;font-size:12px;font-weight:700;border-bottom:2px solid var(--bd2);margin-bottom:4px"><input type="checkbox" id="bc-sel-all" style="accent-color:var(--A)"> Select All</label>'
    +custOpts+'</div>';
  openMo('bulk-share-mo','Bulk Generate & Share',html,function(){
    var m=(document.getElementById('bmode')||{}).value||'bom_price';
    var sc=[];document.querySelectorAll('.bc-cust-cb:checked').forEach(function(cb){sc.push(cb.value);});
    if(!sc.length&&DB.customers.length){toast('Select at least one customer.','warning');return;}
    _executeBulkGenerate(templates,m,sc); closeMo();
  });
  // Set up mode buttons after modal opens
  setTimeout(function(){
    ['bmode-bp','bmode-po'].forEach(function(bid){
      var btn=document.getElementById(bid); if(!btn) return;
      btn.addEventListener('click',function(){
        document.getElementById('bmode').value=btn.dataset.mode;
        document.getElementById('bmode-bp').classList.remove('on');
        document.getElementById('bmode-po').classList.remove('on');
        btn.classList.add('on');
      });
    });
    var selAll=document.getElementById('bc-sel-all');
    if(selAll) selAll.addEventListener('change',function(){document.querySelectorAll('.bc-cust-cb').forEach(function(c){c.checked=selAll.checked;});});
  },50);
}
function _executeBulkGenerate(templates,mode,custIds){
  var results=[]; var margin=CO.marginDefault||20;
  templates.forEach(function(tmpl){
    var custs=custIds.length?custIds.map(function(cid){return DB.customers.find(function(c){return c.id===cid;});}).filter(Boolean):[null];
    custs.forEach(function(cust){
      var q={id:_uid(),qno:_nextQno(),status:'Draft',date:new Date().toISOString().slice(0,10),
        title:tmpl.n,category:tmpl.cat,customer:cust?cust.name:'',customerId:cust?cust.id:'',
        project:'',terms:CO.termsDefault||'',delivery:CO.deliveryDefault||'',validity:CO.validityDefault||'30 days',
        margin:margin,gst:CO.gstDefault!==false,freight:0,other:0,discount:0,
        bomId:tmpl.id,mode:mode,boms:[{tmplId:tmpl.id,name:tmpl.n,qty:1,rows:tmpl.rows?JSON.parse(JSON.stringify(tmpl.rows)):[]}],note:''};
      _calcQuoteTotal(q); DB.quotes.push(q); results.push(q);
      if(q.customer) _actLog('Bulk quote: '+q.title+' for '+q.customer);
    });
  });
  persistDB(); _bulkClear(); go('quotes');
  toast(results.length+' quote'+(results.length!==1?'s':'')+' generated! ✓', 3000, 'success');
}
function _calcQuoteTotal(q){
  var sub=0;
  (q.boms||[]).forEach(function(bom){(bom.rows||[]).forEach(function(r){var rate=r.rate||0;var mg=(r.margin!=null?r.margin:(q.margin||20));sub+=(rate*(1+mg/100))*(r.qty||1)*(bom.qty||1);});});
  var disc=sub*(q.discount||0)/100; var fr=q.freight||0; var oth=q.other||0;
  var taxable=sub-disc+fr+oth; var gst=q.gst?taxable*0.18:0;
  q.subtotal=sub;q.discountAmt=disc;q.total=taxable+gst;q.gstAmt=gst;
}
function _nextQno(){
  var max=0; DB.quotes.forEach(function(q){var n=parseInt((q.qno||'').replace(/[^0-9]/g,''));if(n>max)max=n;}); return (CO.quotePrefx||'Q')+(String(max+1).padStart(3,'0'));
}

// ── SMART BOOKMARK SYSTEM ─────────────────────────────────────────
var _bookmarks = [];  // [{id, label, page, icon}]

function _loadBookmarks() {
  try { var r=localStorage.getItem('ms_bookmarks'); if(r) _bookmarks=JSON.parse(r); } catch(e){}
}
function _saveBookmarks() {
  try { localStorage.setItem('ms_bookmarks', JSON.stringify(_bookmarks)); } catch(e){}
}
function _isBookmarked(page) {
  return _bookmarks.some(function(b){return b.page===page;});
}
function toggleBookmark(page, label, icon) {
  if (_isBookmarked(page)) {
    _bookmarks = _bookmarks.filter(function(b){return b.page!==page;});
    toast('Bookmark removed', 1500);
  } else {
    _bookmarks.push({id:_uid(),page:page,label:label||page,icon:icon||'bm'});
    toast('Bookmarked', 1500, 'success');
  }
  _saveBookmarks();
  _renderBookmarkBtn(page);
  _renderBookmarkBar();
}
function _renderBookmarkBtn(page) {
  var btn = document.getElementById('bm-toggle-btn');
  if (!btn) return;
  var isBm = _isBookmarked(page);
  btn.title = isBm ? 'Remove Bookmark' : 'Bookmark this page';
  btn.style.color = isBm ? 'var(--A)' : 'var(--t3)';
  btn.setAttribute('data-bm', isBm ? '1' : '0');
}
function _renderBookmarkBar() {
  var bar = document.getElementById('bm-bar');
  if (!bar) return;
  if (!_bookmarks.length) { bar.style.display='none'; return; }
  bar.style.display='flex';
  bar.innerHTML = '<span style="font-size:10px;font-weight:700;color:var(--t3);text-transform:uppercase;letter-spacing:.06em;margin-right:6px">Bookmarks:</span>'
    + _bookmarks.map(function(b){
        return '<button class="bm-item" data-page="'+b.page+'" onclick="go(\''+b.page+'\');toggleBookmarksPanel(false)" '
          +'style="display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:var(--ui-r);background:var(--Alt);'
          +'color:var(--A);border:1.5px solid var(--A);font-size:11.5px;font-weight:600;cursor:pointer;font-family:var(--ft)">'
          +'<span>'+b.icon+'</span><span>'+esc(b.label)+'</span>'
          +'<span onclick="event.stopPropagation();_removeBookmark(\''+b.id+'\')" '
          +'style="margin-left:3px;opacity:.5;font-size:10px;cursor:pointer" title="Remove">×</span>'
          +'</button>';
      }).join('');
}
function _removeBookmark(id) {
  _bookmarks = _bookmarks.filter(function(b){return b.id!==id;});
  _saveBookmarks();
  _renderBookmarkBar();
}
function toggleBookmarksPanel(show) {
  var bar = document.getElementById('bm-bar');
  if (!bar) return;
  if (typeof show === 'boolean') { bar.style.display = show ? 'flex' : 'none'; return; }
  bar.style.display = bar.style.display==='flex' ? 'none' : 'flex';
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
  try { var r=localStorage.getItem('ms_recent'); if(r) _recentPages=JSON.parse(r); } catch(e){}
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
          return '<div data-page="'+r.page+'" class="recent-item" style="display:flex;align-items:center;gap:8px;padding:9px 14px;cursor:pointer;font-size:13px" onclick="go(\''+r.page+'\');toggleRecentPanel()">'
            +'<span style="font-size:16px">'+_pageIcon(r.page)+'</span>'
            +'<div style="flex:1"><div style="font-weight:600;color:var(--t0)">'+esc(r.label)+'</div>'
            +'<div style="font-size:11px;color:var(--t3)">'+ago+'</div></div>'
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

window.onerror=function(msg,src,line,col,err){if(typeof console!=='undefined'&&console.error)console.error('[BoxEstimator] Uncaught:',msg,'at',src+':'+line+':'+col,err);return false;};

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
}

function _initDarkMode() {
  try {
    var saved = localStorage.getItem('ms_theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
      var btn = document.getElementById('themeToggleBtn');
      if (btn) btn.setAttribute('title', saved === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  } catch(e){}
}

// ── Clock ──────────────────────────────────────────────
function _startClock() {
  function tick() {
    var el = document.getElementById('clk');
    if (!el) return;
    var now = new Date();
    var h = now.getHours().toString().padStart(2,'0');
    var m = now.getMinutes().toString().padStart(2,'0');
    var s = now.getSeconds().toString().padStart(2,'0');
    el.textContent = h + ':' + m + ':' + s;
  }
  tick();
  setInterval(tick, 1000);
}

// ── Toast (EMS-style, typed) ───────────────────────────
function toastEMS(msg, type, dur) {
  var colors = {success:'#10b981', error:'#ef4444', warning:'#f59e0b', info:'#3b82f6'};
  var bg = colors[type] || colors.success;
  var dur2 = dur || 3000;
  var el = document.createElement('div');
  el.style.cssText = 'background:' + bg + ';color:#fff;padding:10px 18px;border-radius:10px;font-size:13px;font-weight:600;box-shadow:0 4px 16px rgba(0,0,0,.15);animation:toastIn .3s ease;max-width:340px;cursor:pointer;pointer-events:auto;display:flex;align-items:center;gap:8px';
  el.textContent = msg;
  el.onclick = function() { el.remove(); };
  var container = document.getElementById('toast-container');
  if (container) {
    container.appendChild(el);
    setTimeout(function() {
      el.style.animation = 'toastOut .3s ease';
      setTimeout(function() { el.remove(); }, 280);
    }, dur2);
  }
}

// ── Status Pill (EMS ps() function) ───────────────────
function ps(st) {
  if (!st) return '<span class="st-pill" style="background:var(--bg2);color:var(--tx3)">—</span>';
  var colors = {
    'draft': '#9ca3af', 'Draft': '#9ca3af',
    'sent': '#3b82f6', 'Sent': '#3b82f6',
    'won': '#10b981', 'Won': '#10b981',
    'lost': '#ef4444', 'Lost': '#ef4444',
    'invoiced': '#8b5cf6', 'Invoiced': '#8b5cf6',
    'unpaid': '#ef4444', 'Unpaid': '#ef4444',
    'partial': '#f59e0b', 'Partial': '#f59e0b',
    'paid': '#10b981', 'Paid': '#10b981',
    'Open': '#3b82f6', 'Pending': '#f59e0b',
    'Completed': '#10b981', 'Cancelled': '#ef4444',
    'Critical': '#ef4444', 'High': '#f97316',
    'Medium': '#3b82f6', 'Low': '#6b7280',
    'Overdue': '#ef4444', 'On Hold': '#8b5cf6',
    'In Progress': '#f59e0b'
  };
  var c = colors[st] || '#6b7280';
  return '<span class="st-pill" style="background:' + c + '15;color:' + c + ';border:1px solid ' + c + '30">' + st + '</span>';
}

// ── Audit Trail ───────────────────────────────────────
var _auditLog = [];
function logAudit(action, module, recId, detail) {
  _auditLog.unshift({
    ts: new Date().toLocaleString('en-IN', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}),
    action: action,
    module: module,
    recId: recId || '',
    detail: detail || '',
    by: (CO && CO.name) || 'MY SOLAR'
  });
  if (_auditLog.length > 200) _auditLog.pop();
}

function openAuditPanel() {
  var pan = document.getElementById('audit-trail-pan');
  var ov  = document.getElementById('slideOverlay');
  if (!pan) return;
  var body = document.getElementById('audit-trail-body');
  if (body) {
    if (!_auditLog.length) {
      body.innerHTML = '<div style="padding:32px;text-align:center;color:var(--tx3)"><div style="font-size:32px;margin-bottom:8px"></div><div style="font-size:13px">No audit records yet</div></div>';
    } else {
      body.innerHTML = _auditLog.map(function(a) {
        return '<div style="padding:10px;border-bottom:1px solid var(--bd2);font-size:12px">' +
          '<div style="display:flex;justify-content:space-between;margin-bottom:3px">' +
          '<span style="font-weight:700;color:var(--tx1)">' + a.action + ' — ' + a.module + '</span>' +
          '<span style="color:var(--tx3);font-size:10px">' + a.ts + '</span></div>' +
          (a.recId ? '<span style="color:var(--tx3)">' + a.recId + '</span> ' : '') +
          (a.detail ? '<span style="color:var(--tx2)">' + a.detail + '</span>' : '') +
        '</div>';
      }).join('');
    }
  }
  pan.classList.add('open');
  if (ov) ov.classList.add('open');
}

function closeAuditPanel() {
  var pan = document.getElementById('audit-trail-pan');
  var ov  = document.getElementById('slideOverlay');
  if (pan) pan.classList.remove('open');
  if (ov)  ov.classList.remove('open');
}

function closeSlide() {
  closeAuditPanel();
  var ov = document.getElementById('slideOverlay');
  if (ov) ov.classList.remove('open');
}

// ── Live Ticker (EMS updateTicker ported) ─────────────
function updateTicker() {
  var el = document.getElementById('tickerContent');
  if (!el) return;
  var items = [];
  var now = new Date();

  // Summary
  var totalQ = DB.quotes.length;
  var wonQ   = DB.quotes.filter(function(q){return q.status==='won';}).length;
  var draftQ = DB.quotes.filter(function(q){return q.status==='draft';}).length;
  items.push('<span class="ticker-item"><span class="ticker-dot"></span>Quotes: <b>' + totalQ + '</b> total · Won: <b>' + wonQ + '</b> · Draft: <b>' + draftQ + '</b></span>');

  // Expiring soon
  var expiring = DB.quotes.filter(function(q) {
    if (q.status==='won'||q.status==='lost'||q.status==='invoiced') return false;
    var d = quoteExpireDays(q);
    return d !== null && d >= 0 && d <= 7;
  });
  if (expiring.length) {
    expiring.slice(0,3).forEach(function(q) {
      var d = quoteExpireDays(q);
      items.push('<span class="ticker-item" style="color:var(--R)"><span class="ticker-dot" style="background:var(--R)"></span> ' + q.qno + ' expires in ' + d + 'd</span>');
    });
  }

  // Unpaid invoices
  var unpaid = DB.invoices.filter(function(i){return i.status==='unpaid';});
  if (unpaid.length) {
    var unpaidTotal = unpaid.reduce(function(s,i){return s+(i.amount||0);}, 0);
    items.push('<span class="ticker-item"><span class="ticker-dot" style="background:var(--or)"></span> Unpaid invoices: <b>' + unpaid.length + '</b> · ₹' + fmt(unpaidTotal) + '</span>');
  }

  // Recent activity
  DB.activity.slice(0,3).forEach(function(a) {
    var _amsg = (typeof a === 'string') ? a : (a && a.msg ? a.msg : JSON.stringify(a));
    items.push('<span class="ticker-item"><span class="ticker-dot" style="background:var(--B)"></span>' + _amsg + '</span>');
  });

  // Pipeline value
  var pipelineVal = DB.quotes.filter(function(q){return q.status==='draft'||q.status==='sent';})
    .reduce(function(s,q){return s+(q.final||q.sell||0);}, 0);
  if (pipelineVal > 0) {
    items.push('<span class="ticker-item"><span class="ticker-dot"></span>Pipeline: ₹' + fmt(pipelineVal) + '</span>');
  }

  if (!items.length) items.push('<span class="ticker-item">MY SOLAR Box Estimator 360 — Ready</span>');

  // Repeat items for continuous scroll
  el.innerHTML = items.join('') + '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;' + items.join('');
}

// ── Global Spotlight Search (EMS openOdooSearch ported) ─
var _osearchCat = '';

function openOdooSearch() {
  document.getElementById('osearchOverlay').classList.add('open');
  document.getElementById('osearchPanel').classList.add('open');
  var inp = document.getElementById('osearchInput');
  if (inp) { inp.value = ''; inp.focus(); }
  _osearchCat = '';
  _renderOsearchHint();
}

function closeOdooSearch() {
  document.getElementById('osearchOverlay').classList.remove('open');
  document.getElementById('osearchPanel').classList.remove('open');
}

function odooSearchCat(cat) {
  _osearchCat = cat;
  var inp = document.getElementById('osearchInput');
  if (inp) inp.focus();
  _updateOsearchFilters();
  odooSearchLive(inp ? inp.value : '');
}

function _updateOsearchFilters() {
  var el = document.getElementById('osearchFilters');
  if (!el) return;
  var cats = ['quotes','customers','products','invoices','purchase','commands'];
  el.innerHTML = cats.map(function(c) {
    var icons = {quotes:'',customers:'',products:'',invoices:'',purchase:'',commands:'⌘'};
    return '<button class="osearch-filter' + (_osearchCat===c?' active':'') + '" onclick="odooSearchCat(\'' + c + '\')">' +
      (icons[c]||'') + ' ' + c.charAt(0).toUpperCase()+c.slice(1) + '</button>';
  }).join('');
}

function _renderOsearchHint() {
  var el = document.getElementById('osearchResults');
  if (!el) return;
  el.innerHTML = '<div class="osearch-hint">' +
    '<div class="osearch-hint-title">Quick Search</div>' +
    '<div class="osearch-hint-row"><kbd style="background:var(--bg2);padding:2px 6px;border-radius:4px;border:1px solid var(--bd2)">↑↓</kbd> Navigate <kbd style="background:var(--bg2);padding:2px 6px;border-radius:4px;border:1px solid var(--bd2)">⏎</kbd> Open <kbd style="background:var(--bg2);padding:2px 6px;border-radius:4px;border:1px solid var(--bd2)">Esc</kbd> Close</div>' +
    '<div class="osearch-cats">' +
    ['quotes','customers','products','invoices','purchase','commands'].map(function(c) {
      var icons = {quotes:'',customers:'',products:'',invoices:'',purchase:'',commands:'⌘'};
      return '<div class="osearch-cat" onclick="odooSearchCat(\'' + c + '\')">' + (icons[c]||'') + ' ' + c.charAt(0).toUpperCase()+c.slice(1) + '</div>';
    }).join('') +
    '</div></div>';
}

var _osearchIdx = -1;
function odooSearchLive(q) {
  var body = document.getElementById('osearchBody');
  if (!body) return;
  if (!q || q.length < 1) { _renderOsearchHint(); return; }
  _osearchIdx = -1;
  var results = [];
  var ql = q.toLowerCase();

  var searchCats = _osearchCat ? [_osearchCat] : ['quotes','customers','products','invoices','purchase','commands'];

  if (searchCats.indexOf('quotes') >= 0) {
    DB.quotes.filter(function(q2) {
      return (q2.qno||'').toLowerCase().includes(ql) ||
             (q2.customer||'').toLowerCase().includes(ql) ||
             (q2.title||'').toLowerCase().includes(ql);
    }).slice(0,5).forEach(function(q2) {
      results.push({ico:'', title:q2.qno + ' — ' + (q2.customer||'—'), sub:'₹'+fmt(q2.final||q2.sell||0) + ' · ' + (q2.status||''), fn:function(){closeOdooSearch();editQ(q2.id);} });
    });
  }
  if (searchCats.indexOf('customers') >= 0) {
    DB.customers.filter(function(c) {
      return (c.name||'').toLowerCase().includes(ql) || (c.firm||'').toLowerCase().includes(ql);
    }).slice(0,4).forEach(function(c) {
      results.push({ico:'', title:c.name + (c.firm?' — '+c.firm:''), sub:c.phone||c.email||'', fn:function(){closeOdooSearch();go('customers');}});
    });
  }
  if (searchCats.indexOf('products') >= 0) {
    DB.products.filter(function(p) {
      return (p.n||'').toLowerCase().includes(ql) || (p.cat||'').toLowerCase().includes(ql) || (p.spec||'').toLowerCase().includes(ql);
    }).slice(0,5).forEach(function(p) {
      results.push({ico:'', title:p.n, sub:p.cat + ' · ' + (p.spec||''), fn:function(){closeOdooSearch();mTab='products';go('masters');}});
    });
  }
  if (searchCats.indexOf('invoices') >= 0) {
    DB.invoices.filter(function(i) {
      return (i.no||'').toLowerCase().includes(ql)||(i.customer||'').toLowerCase().includes(ql);
    }).slice(0,4).forEach(function(i) {
      results.push({ico:'', title:i.no + ' — ' + (i.customer||'—'), sub:'₹'+fmt(i.amount||0)+' · '+i.status, fn:function(){closeOdooSearch();go('invoices');}});
    });
  }
  if (searchCats.indexOf('commands') >= 0) {
    CMD_ACTIONS.filter(function(a) {
      return (a.label||'').toLowerCase().includes(ql)||(a.sub||'').toLowerCase().includes(ql);
    }).slice(0,4).forEach(function(a) {
      results.push({ico:a.ico||'⌘', title:a.label, sub:a.sub, fn:function(){closeOdooSearch();try{eval(a.fn);}catch(e){}}});
    });
  }

  if (!results.length) {
    body.innerHTML = '<div class="osearch-empty"><div class="osearch-empty-icon">' + icon('search','') + '</div><div style="font-size:13px">No results for "' + esc(q) + '"</div></div>';
    return;
  }

  body.innerHTML = results.map(function(r, i) {
    return '<div class="osearch-res-item" id="osr-' + i + '" onclick="this._fn&&this._fn()">' +
      '<div class="osearch-res-ico">' + (r.title||'?').charAt(0).toUpperCase() + '</div>' +
      '<div class="osearch-res-content">' +
        '<div class="osearch-res-title">' + esc(r.title) + '</div>' +
        '<div class="osearch-res-sub">' + esc(r.sub||'') + '</div>' +
      '</div></div>';
  }).join('');

  // Attach click handlers
  results.forEach(function(r, i) {
    var el = document.getElementById('osr-' + i);
    if (el) el._fn = r.fn;
  });
}

function odooSearchKeyNav(e) {
  var items = document.querySelectorAll('.osearch-res-item');
  if (e.key === 'ArrowDown') { _osearchIdx = Math.min(_osearchIdx+1, items.length-1); }
  else if (e.key === 'ArrowUp') { _osearchIdx = Math.max(_osearchIdx-1, 0); }
  else if (e.key === 'Enter') { if (items[_osearchIdx] && items[_osearchIdx]._fn) { items[_osearchIdx]._fn(); return; } }
  else if (e.key === 'Escape') { closeOdooSearch(); return; }
  items.forEach(function(el, i) { el.classList.toggle('hi', i === _osearchIdx); });
  if (items[_osearchIdx]) items[_osearchIdx].scrollIntoView({block:'nearest'});
}

// ── Sidebar nav active state ───────────────────────────
function _updateSidebarActive(pg) {
  document.querySelectorAll('.ni,.sni').forEach(function(n) { n.classList.remove('on'); });
  var el = document.getElementById('sni-' + pg);
  if (el) el.classList.add('on');
}

// ── Render wrapper (wraps all page renders in .fin) ───
function _renderPage(html) {
  var cnt = document.getElementById('cnt');
  if (cnt) cnt.innerHTML = '<div class="fin" style="animation:fadeIn .22s var(--ease)">' + html + '</div>';
}

// ── Mobile sidebar toggle ─────────────────────────────
function _initMobileNav() {
  var side = document.getElementById('side');
  var ov   = document.getElementById('nav-overlay');
  // Touch swipe to close
  if (side) {
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        closeOdooSearch();
        closeCmdPal();
        closeNotes();
        side.classList.remove('nav-open');
        if(document.getElementById('mo')&&document.getElementById('mo').classList.contains('on'))closeMo();
      }
    if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();
      if(PAGE==='build'){saveQuoteNew();}else if(PAGE==='profile'){saveCoProfile();}}
    if((e.ctrlKey||e.metaKey)&&e.key==='n'){e.preventDefault();newQuote();}
    if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();if(typeof openOdooSearch==='function')openOdooSearch();}
    });
  }
}

// ── Override toast() to use EMS-style toast ───────────
// The original toast() function will be replaced:
// We intercept it and forward to EMS toast
function _installToastOverride() {
  // Store original
  var _origToast = window.toast;
  window.toast = function(msg, dur, type) {
    // Use EMS toast only (legacy #toast skipped to avoid double notifications)
    // if (typeof _origToast === 'function') { try { _origToast(msg, dur); } catch(e) {} }
    var t = 'success';
    
    
    if (type) t = type;
    toastEMS(msg, t, dur || 3000);
  };
}

// ── Undo/Redo UI (EMS-style header buttons) ───────────
function _refreshUndoUI_EMS() {
  var ub = document.getElementById('undoBtn');
  var rb = document.getElementById('redoBtn');
  var ui = document.getElementById('undoInfo');
  if (ub) ub.disabled = (_undoStack.length === 0);
  if (rb) rb.disabled = (_redoStack.length === 0);
  if (ui) ui.textContent = _undoStack.length ? _undoStack.length + ' steps' : '';
}

// Patch _refreshUndoUI to also call EMS version
var _origRefreshUndoUI;
function _patchUndoUI() {
  if (typeof _refreshUndoUI === 'function') {
    _origRefreshUndoUI = _refreshUndoUI;
    _refreshUndoUI = function() {
      _origRefreshUndoUI();
      _refreshUndoUI_EMS();
    };
  }
}

// ── Activity Log panel (EMS-style) ────────────────────
/* showActivityLog: see original BE engine below */


// ── Override openMo to use EMS modal style ────────────
var _origOpenMo;
function _patchOpenMo() {
  if (typeof openMo === 'function') {
    _origOpenMo = openMo;
    // openMo uses modal-box / mobg elements which now have EMS styles
    // No change needed — just ensure they exist
  }
}

// ── Init function additions ────────────────────────────
function _emsInit() {
  _initDarkMode();
  _startClock();
  _installToastOverride();
  _patchUndoUI();
  _patchOpenMo();
  _initMobileNav();
  // Start ticker after DB is loaded
  setTimeout(updateTicker, 500);
  // Refresh ticker every 60s
  setInterval(updateTicker, 60000);
  // go() already updates .sni/.ni via querySelectorAll('.sni,.ni') - no wrapping needed
  // Render pages using the content wrapper
  // (existing go() already handles this via #cnt.innerHTML)
}

/* ── END EMS INTEGRATION ADDITIONS ────────────────────── */

/* Original Box Estimator Engine */
'use strict';
/* ══════════════════════════════════════════════════════
   DATA
══════════════════════════════════════════════════════ */
const DB = {
  brands: [
    {id:"thelex",n:"THELEX",cat:"Primary",on:1,note:"In-house primary brand, solar protection equipment"},
    {id:"electrocom",n:"Electrocom",cat:"Primary",on:1,note:"Enclosure manufacturer"},
    {id:"connectwell",n:"Connectwell",cat:"Primary",on:1,note:"Terminal blocks & DIN accessories"},
    {id:"polycab",n:"Polycab",cat:"Primary",on:1,note:"Cables & wires - TUV & FRLS"},
    {id:"waacab",n:"Waacab",cat:"Primary",on:1,note:"DC TUV solar cables"},
    {id:"precision",n:"Precision",cat:"Primary",on:1,note:"Din rails 35mm"},
    {id:"havells",n:"Havells",cat:"Primary",on:1,note:"MCBs, MCCBs, SPDs, Isolators"},
    {id:"finder",n:"Finder",cat:"Import",on:1,note:"Italian SPDs & relays"},
    {id:"mersen",n:"Mersen",cat:"Import",on:1,note:"French fuses & SPDs (formerly Ferraz Shawmut)"},
    {id:"elmex",n:"Elmex",cat:"Import",on:1,note:"Terminal blocks & SPDs"},
    {id:"schneider",n:"Schneider",cat:"Import",on:1,note:"MCBs & SPDs"},
    {id:"abb",n:"ABB",cat:"Import",on:1,note:"MCBs, MCCBs, Contactors"},
    {id:"lt",n:"L&T",cat:"Primary",on:1,note:"MCBs, MCCBs, Contactors, Spreaders"},
    {id:"cs",n:"C&S",cat:"Primary",on:1,note:"MCBs & SPDs"},
    {id:"hpl",n:"HPL",cat:"Primary",on:1,note:"MCCBs & components"},
    {id:"flux",n:"Flux",cat:"Import",on:1,note:"SPDs"},
    {id:"beswitch",n:"BeSwitch",cat:"Import",on:1,note:"SPDs"},
    {id:"iclosure",n:"Iclosure",cat:"Primary",on:1,note:"Branded enclosure boxes"},
    {id:"solbox",n:"SOLBOX",cat:"Primary",on:1,note:"SOLBOX brand metal enclosures"},
    {id:"mysolar",n:"MY SOLAR",cat:"Primary",on:1,note:"MY SOLAR brand fabricated enclosures"},
    {id:"trinity",n:"Trinity",cat:"Import",on:1,note:"FRP IP67 enclosures"},
    {id:"fibox",n:"Fibox",cat:"Import",on:1,note:"Polycarbonate enclosures - Nordic"},
    {id:"schutz",n:"SCHUTZ",cat:"Import",on:1,note:"Fuse holders & links"},
    {id:"hindal",n:"Hindal Co.",cat:"Primary",on:1,note:"Aluminium busbars"},
    {id:"selec",n:"Selec",cat:"Primary",on:1,note:"Relays, meters, monitoring devices"},
    {id:"multispan",n:"MULTISPAN",cat:"Primary",on:1,note:"Voltage monitoring relays SVR"},
    {id:"ningbo",n:"Ningbo Jinguva",cat:"Import",on:1,note:"MC4 solar connectors"},
    {id:"phoenix",n:"Phoenix Contact",cat:"Import",on:1,note:"Terminal blocks & components"},
    {id:"siemens",n:"Siemens",cat:"Import",on:1,note:"MCBs & MCCBs"},
    {id:"delta",n:"Delta",cat:"Import",on:1,note:"Power supplies & electronics"}
  ],
  products: [
    {id:"enclosure_box",n:"Enclosure Box",cat:"Enclosure",spec:"Various sizes IP65/IP67 plastic & metal",on:1},
    {id:"dc_spd",n:"DC SPD",cat:"DC Protection",spec:"600Vdc/1000Vdc Type-2 40kA",on:1},
    {id:"ac_spd",n:"AC SPD",cat:"AC Protection",spec:"1Ph/3Ph Type-2 40kA 320Vac",on:1},
    {id:"dc_fuse",n:"DC Fuse",cat:"DC Protection",spec:"15A/20A/30A 1000Vdc 10x38mm",on:1},
    {id:"solar_pv_fuse",n:"Solar PV Fuse",cat:"DC Protection",spec:"15A/20A/30A 1000Vdc fuse+holder",on:1},
    {id:"dc_mcb",n:"DC MCB",cat:"DC Protection",spec:"16A/32A/50A 500-1000Vdc 2P/4P",on:1},
    {id:"ac_mcb",n:"AC MCB",cat:"AC Protection",spec:"16A/25A/32A/63A 2P/4P 230-415Vac",on:1},
    {id:"ac_mccb",n:"AC MCCB",cat:"AC Protection",spec:"100A-400A 4P 10-36kA",on:1},
    {id:"ac_isolator",n:"AC Isolator",cat:"AC Protection",spec:"32A/40A/63A 4P",on:1},
    {id:"ac_contactor",n:"AC Contactor",cat:"AC Protection",spec:"32A-200A 4P AC1",on:1},
    {id:"voltage_relay",n:"Voltage Monitoring relay",cat:"AC Protection",spec:"UV/OV SVR adjustable",on:1},
    {id:"terminal_block",n:"Terminal Block",cat:"Accessories",spec:"6/10/16/25 Sq.mm DIN mount",on:1},
    {id:"end_plate",n:"End Plate",cat:"Accessories",spec:"Standard Connectwell",on:1},
    {id:"end_stopper",n:"End Stopper",cat:"Accessories",spec:"PVC end clamp screw type",on:1},
    {id:"separator",n:"Separator",cat:"Accessories",spec:"DIN rail separator",on:1},
    {id:"earthing_tb",n:"Earthing T.B.",cat:"Accessories",spec:"6/10 Sq.mm earth terminal",on:1},
    {id:"din_rail",n:"Din Rail",cat:"Accessories",spec:"35mm DIN rail",on:1},
    {id:"cable",n:"Cable",cat:"Cables",spec:"2.5/4/6/10/16/25 Sq.mm TUV/FRLS",on:1},
    {id:"dc_cable",n:"DC Cable",cat:"Cables",spec:"4/6 Sq.mm TUV 1000V",on:1},
    {id:"cable_gland",n:"Cable Gland",cat:"Accessories",spec:"PG 7/13.5/21/25 brass/nylon",on:1},
    {id:"lugs",n:"Lugs",cat:"Accessories",spec:"4/6/10/16 Sq.mm pin/twin",on:1},
    {id:"busbar",n:"Busbar",cat:"Accessories",spec:"Alu. 25x10/30x10/40x10 mm",on:1},
    {id:"mounting_plate",n:"Mounting Plate",cat:"Accessories",spec:"MS/GI perforated mounting plate",on:1},
    {id:"mc4_connector",n:"MC4 Connector",cat:"Connectors",spec:"MC4 4-6 Sq.mm 30A 1000Vdc",on:1},
    {id:"led_indicator",n:"LED Indicator",cat:"Accessories",spec:"230V 22.5mm R/Y/B/G/W",on:1},
    {id:"miscellaneous",n:"Miscellaneous",cat:"Accessories",spec:"Sleeves, lugs, labels, tapes",on:1},
    {id:"labour",n:"Labour",cat:"Labour",spec:"Assembly & testing labour",on:1},
    {id:"ac_mccb_spreader",n:"AC MCCB with Spreader",cat:"AC Protection",spec:"MCCB with spreader terminal",on:1},
    {id:"ct",n:"CT",cat:"Metering",spec:"Current transformer 0.5 class",on:1},
    {id:"mfm",n:"MFM",cat:"Metering",spec:"Multifunction meter KWH RS485",on:1}
  ],
  boms: [
    {
        "id": "dcdb_11",
        "n": "DCDB 1IN1OUT FST 600V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "1in1out",
            "fst",
            "600v",
            "solar"
        ],
        "specs": "1IN/1OUT, Fuse+SPD+TB, 600Vdc, up to 6.6kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "branded",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 1.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex_star",
                "n": "DC SPD",
                "qty": 1.0,
                "rate": 200.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 3.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "kripson",
                "n": "Separator",
                "qty": 2.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 6.0
            },
            {
                "pid": "cable",
                "bid": "waacab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 6.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 30.0
            }
        ]
    },
    {
        "id": "dcdb_22",
        "n": "DCDB 2IN2OUT 2F2ST 600V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "2in2out",
            "fst",
            "600v",
            "solar"
        ],
        "specs": "2IN/2OUT, 2Fuse+2SPD+TB, 600Vdc, up to 13.2kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 260.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 2.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 390.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 6.0,
                "rate": 12.64
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 6.0,
                "rate": 1.5
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 4.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 6.0
            },
            {
                "pid": "cable",
                "bid": "waacab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 5.0,
                "rate": 40.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 15.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 80.0
            }
        ]
    },
    {
        "id": "dcdb_33",
        "n": "DCDB 3IN3OUT 3F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "3in3out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "3IN/3OUT, 3Fuse+2SPD+TB, 1000Vdc, up to 19.8kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 900.0
            },
            {
                "pid": "solar_pv_fuse",
                "bid": "thelex",
                "n": "Solar PV Fuse",
                "qty": 3.0,
                "rate": 95.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 570.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 9.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 6.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 8.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 3.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 7.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 18.0,
                "rate": 1.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 110.0
            }
        ]
    },
    {
        "id": "dcdb_44",
        "n": "DCDB 4IN4OUT 4F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "4in4out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "4IN/4OUT, 4Fuse+4SPD+TB, 1000Vdc, up to 26.4kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 1100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 4.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 12.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 8.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 12.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 25.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 9.0,
                "rate": 2.8
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 24.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 350.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 130.0
            }
        ]
    },
    {
        "id": "dcdb_55",
        "n": "DCDB 5IN5OUT 5F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "5in5out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "5IN/5OUT, 5Fuse+2SPD+TB, 1000Vdc, up to 33kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 5.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 15.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 10.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 19.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 5.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 11.0,
                "rate": 3.5
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 24.0,
                "rate": 1.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_66",
        "n": "DCDB 6IN6OUT 6F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "6in6out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "6IN/6OUT, 6Fuse+4SPD+TB, 1000Vdc, up to 39.6kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 6.0,
                "rate": 110.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 6.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 18.0,
                "rate": 13.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 12.0,
                "rate": 1.8
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 22.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 6.0,
                "rate": 20.0
            },
            {
                "pid": "mc4_connector",
                "bid": "branded",
                "n": "Mc4",
                "qty": 13.0,
                "rate": 19.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 36.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_77",
        "n": "DCDB 7IN7OUT 7F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "7in7out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "7IN/7OUT, 7Fuse+2SPD+TB, 1000Vdc, up to 46.2kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 7.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 15.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 14.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 25.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 7.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 15.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 36.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 350.0
            }
        ]
    },
    {
        "id": "dcdb_88",
        "n": "DCDB 8IN8OUT 8F2ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "8in8out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "8IN/8OUT, 8Fuse+2SPD+TB, 1000Vdc, up to 52.8kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 8.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 2.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 24.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 16.0,
                "rate": 1.65
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 30.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 8.0,
                "rate": 20.0
            },
            {
                "pid": "mc4_connector",
                "bid": "ningbo_jinguva",
                "n": "MC4 PANEL",
                "qty": 17.0,
                "rate": 22.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 51.0,
                "rate": 2.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 1000.0
            }
        ]
    },
    {
        "id": "dcdb_99",
        "n": "DCDB 9IN9OUT 9F9ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "9in9out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "9IN/9OUT, 9Fuse+9SPD+TB, 1000Vdc, up to 59.4kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 1800.0
            },
            {
                "pid": "dc_fuse",
                "bid": "schutz",
                "n": "DC Fuse",
                "qty": 9.0,
                "rate": 120.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 750.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 27.0,
                "rate": 10.87
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 18.0,
                "rate": 3.0
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 37.0,
                "rate": 3.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 20.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 9.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 19.0,
                "rate": 4.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 54.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 14.5
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 500.0
            }
        ]
    },
    {
        "id": "dcdb_1010",
        "n": "DCDB 10IN10OUT 10M4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "10in10out",
            "mst",
            "1000v",
            "solar"
        ],
        "specs": "10IN/10OUT, 10MCB+4SPD+TB, 1000Vdc, up to 108kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2200.0
            },
            {
                "pid": "dc_mcb",
                "bid": "thelex",
                "n": "DC MCB",
                "qty": 10.0,
                "rate": 750.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex_supreme",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 30.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 20.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 40.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 35.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 10.0,
                "rate": 40.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 21.0,
                "rate": 2.65
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 66.0,
                "rate": 1.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 400.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 14.5
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 500.0
            }
        ]
    },
    {
        "id": "dcdb_1212",
        "n": "DCDB 12IN12OUT 12F4ST 1000V",
        "cat": "DCDB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "12in12out",
            "fst",
            "1000v",
            "solar"
        ],
        "specs": "12IN/12OUT, 12Fuse+4SPD+TB, 1000Vdc",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2100.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC Fuse",
                "qty": 12.0,
                "rate": 90.0
            },
            {
                "pid": "dc_spd",
                "bid": "thelex",
                "n": "DC SPD",
                "qty": 4.0,
                "rate": 700.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 30.0,
                "rate": 11.5
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 20.0,
                "rate": 1.35
            },
            {
                "pid": "separator",
                "bid": "connectwell",
                "n": "Separator",
                "qty": 36.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 2.0,
                "rate": 35.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 10.0,
                "rate": 40.0
            },
            {
                "pid": "mc4_connector",
                "bid": "elmex",
                "n": "MC4 PANEL",
                "qty": 25.0,
                "rate": 2.65
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 60.0,
                "rate": 2.0
            },
            {
                "pid": "mounting_plate",
                "bid": "my_solar",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 400.0
            },
            {
                "pid": "earthing_tb",
                "bid": "connectwell",
                "n": "Earthing T.B.",
                "qty": 1.0,
                "rate": 12.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 700.0
            }
        ]
    },
    {
        "id": "acdb_1ph",
        "n": "ACDB 1Ph MST 25A/32A",
        "cat": "ACDB 1Ph",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "1ph",
            "mst",
            "solar"
        ],
        "specs": "25A/32A, 1Ph MCB+SPD, 230Vac, up to 7.36kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "branded",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "ac_mcb",
                "bid": "thelex",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 200.0
            },
            {
                "pid": "ac_spd",
                "bid": "flux",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 110.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 2.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.65
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 2.0,
                "rate": 2.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 4.5
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 1.0,
                "rate": 30.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 6.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 30.0
            }
        ]
    },
    {
        "id": "acdb_3ph",
        "n": "ACDB 3Ph MST 16A/32A",
        "cat": "ACDB 3Ph",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "3ph",
            "mst",
            "solar"
        ],
        "specs": "16A/32A, 3Ph MCB+SPD, 720Vac, up to 23kW",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 220.0
            },
            {
                "pid": "ac_mcb",
                "bid": "c_s",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 560.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 549.02
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "Terminal Block",
                "qty": 4.0,
                "rate": 11.43
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 1.0,
                "rate": 1.35
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 2.0,
                "rate": 1.65
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 40.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 3.0,
                "rate": 9.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 12.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 75.0
            }
        ]
    },
    {
        "id": "dc_combiner",
        "n": "DC Combiner Box 2In1Out FST",
        "cat": "Combiner",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "combiner",
            "2in1out",
            "solar"
        ],
        "specs": "2In/1Out DC Combiner, Fuse+SPD, 600Vdc",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "dc_fuse",
                "bid": "thelex",
                "n": "DC FUSE",
                "qty": 2.0,
                "rate": 115.0
            },
            {
                "pid": "dc_spd",
                "bid": "flux",
                "n": "DC SPD",
                "qty": 1.0,
                "rate": 150.0
            },
            {
                "pid": "terminal_block",
                "bid": "connectwell",
                "n": "O/P Terminal Block",
                "qty": 2.0,
                "rate": 15.0
            },
            {
                "pid": "end_plate",
                "bid": "connectwell",
                "n": "End Plate",
                "qty": 4.0,
                "rate": 2.0
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 5.0,
                "rate": 2.0
            },
            {
                "pid": "dc_cable",
                "bid": "polycab",
                "n": "DC Cable",
                "qty": 2.0,
                "rate": 36.0
            },
            {
                "pid": "din_rail",
                "bid": "branded",
                "n": "Din rail",
                "qty": 1.0,
                "rate": 20.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable gland",
                "qty": 3.0,
                "rate": 3.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 8.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 85.0
            }
        ]
    },
    {
        "id": "ac_isolator",
        "n": "AC Isolator Box 3Ph 40A",
        "cat": "AC Isolator",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "isolator",
            "3ph",
            "solar"
        ],
        "specs": "40A 3Ph AC Isolator, IP65 Box",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 96.0
            },
            {
                "pid": "ac_isolator",
                "bid": "havells",
                "n": "AC Isolator",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 2.0,
                "rate": 2.35
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellineous",
                "qty": 1.0,
                "rate": 20.0
            }
        ]
    },
    {
        "id": "acdb_nvr_3ph",
        "n": "ACDB 3Ph NVR 32A (With Contactor)",
        "cat": "ACDB+NVR",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "nvr",
            "3ph",
            "contactor",
            "solar"
        ],
        "specs": "32A 3Ph MCB+SPD+NVR Contactor+Relay",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "electrocom",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 250.0
            },
            {
                "pid": "ac_mcb",
                "bid": "havells",
                "n": "AC MCB",
                "qty": 1.0,
                "rate": 665.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 750.0
            },
            {
                "pid": "ac_contactor",
                "bid": "c_s",
                "n": "AC Contactor",
                "qty": 1.0,
                "rate": 1100.0
            },
            {
                "pid": "voltage_relay",
                "bid": "multispan",
                "n": "Voltage Monitoring relay",
                "qty": 1.0,
                "rate": 420.0
            },
            {
                "pid": "end_stopper",
                "bid": "connectwell",
                "n": "End Stopper",
                "qty": 4.0,
                "rate": 5.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 15.0
            },
            {
                "pid": "cable",
                "bid": "polycab",
                "n": "Cable",
                "qty": 4.0,
                "rate": 36.0
            },
            {
                "pid": "cable_gland",
                "bid": "branded",
                "n": "Cable Gland",
                "qty": 3.0,
                "rate": 10.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 20.0,
                "rate": 1.0
            },
            {
                "pid": "miscellaneous",
                "bid": "thelex",
                "n": "Miscellaneous",
                "qty": 1.0,
                "rate": 200.0
            }
        ]
    },
    {
        "id": "acdb_combiner",
        "n": "ACDB Combiner Box 3In1Out MCCB",
        "cat": "AC Combiner",
        "in": 1,
        "out": 1,
        "tags": [
            "acdb",
            "combiner",
            "mccb",
            "3in1out",
            "solar"
        ],
        "specs": "3In/1Out, MCCB+SPD, 719Vac (Large Capacity)",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "mysolar",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 15000.0
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "I/P AC MCCB",
                "qty": 2.0,
                "rate": 12922.4
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "I/P AC MCCB",
                "qty": 1.0,
                "rate": 5469.4
            },
            {
                "pid": "ac_mccb",
                "bid": "l_t",
                "n": "O/P AC MCCB",
                "qty": 1.0,
                "rate": 38285.0
            },
            {
                "pid": "ac_spd",
                "bid": "thelex",
                "n": "AC SPD",
                "qty": 1.0,
                "rate": 700.0
            },
            {
                "pid": "busbar",
                "bid": "hindal_co",
                "n": "Busbar",
                "qty": 15.0,
                "rate": 420.0
            },
            {
                "pid": "din_rail",
                "bid": "precision",
                "n": "Din Rail",
                "qty": 1.0,
                "rate": 40.0
            },
            {
                "pid": "led_indicator",
                "bid": "branded",
                "n": "Indicator",
                "qty": 3.0,
                "rate": 35.0
            },
            {
                "pid": "cable_gland",
                "bid": "standard",
                "n": "Cable Gland",
                "qty": 4.0,
                "rate": 350.0
            },
            {
                "pid": "lugs",
                "bid": "branded",
                "n": "Lugs",
                "qty": 10.0,
                "rate": 3.0
            },
            {
                "pid": "mounting_plate",
                "bid": "branded",
                "n": "Mounting Plate",
                "qty": 1.0,
                "rate": 0.0
            },
            {
                "pid": "miscellaneous",
                "bid": "branded",
                "n": "Miscellenious",
                "qty": 1.0,
                "rate": 2000.0
            },
            {
                "pid": "labour",
                "bid": "my_solar",
                "n": "Labour",
                "qty": 1.0,
                "rate": 4000.0
            }
        ]
    },
    {
        "id": "dc_smb",
        "n": "DC String Monitoring Combiner 10CH",
        "cat": "SMB",
        "in": 1,
        "out": 1,
        "tags": [
            "dcdb",
            "smb",
            "monitoring",
            "combiner",
            "solar"
        ],
        "specs": "10 Channel String Monitor+Combiner, Fibox IP67",
        "items": [
            {
                "pid": "enclosure_box",
                "bid": "fibox",
                "n": "Enclosure Box",
                "qty": 1.0,
                "rate": 2650.0
            }
        ]
    }
],
  prices: {
    "finder_dc_spd": 460,
    "thelex_dc_spd": 850,
    "thelex_ac_spd": 460,
    "finder_ac_spd": 850,
    "elmex_ac_spd": 475,
    "thelex_dc_fuse": 90,
    "mersen_dc_fuse": 150,
    "thelex_solar_pv_fuse": 110,
    "mersen_solar_pv_fuse": 150,
    "thelex_dc_mcb": 500,
    "havells_dc_mcb": 310,
    "lt_dc_mcb": 750,
    "thelex_ac_mcb": 200,
    "havells_ac_mcb": 290,
    "cs_ac_mcb": 560,
    "lt_ac_mcb": 838,
    "lt_ac_mccb": 5200,
    "lt_ac_mccb_spreader": 6200,
    "electrocom_enclosure_box": 96,
    "solbox_enclosure_box": 3600,
    "mysolar_enclosure_box": 4300,
    "trinity_enclosure_box": 5800,
    "connectwell_terminal_block": 11,
    "connectwell_end_plate": 2,
    "connectwell_end_stopper": 2,
    "precision_din_rail": 6,
    "polycab_cable": 30,
    "polycab_dc_cable": 36,
    "thelex_cable_gland": 3,
    "thelex_lugs": 1,
    "hindal_busbar": 420,
    "thelex_miscellaneous": 50,
    "ningbo_mc4_connector": 22,
    "havells_led_indicator": 75,
    "selec_voltage_relay": 850,
    "selec_ct": 500,
    "selec_mfm": 2000
},
  quotes: [],
  customers: [],
  invoices: [],
  purchases: [],
  pricelists: [],
  activity: [],
  cats: ['DCDB','ACDB 1Ph','ACDB 3Ph','Combiner','AC Isolator','ACDB+NVR','AC Combiner','SMB']
};


/* ══════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════ */
let _uid = 3000;
function _seedUid() {
  var ids = [];
  [(DB.quotes||[]),(DB.customers||[]),(DB.invoices||[]),(DB.purchases||[]),(DB.boms||[])]
    .forEach(function(arr){arr.forEach(function(r){if(+r.id>0)ids.push(+r.id);});});
  if (ids.length) _uid = Math.max(_uid, Math.max.apply(null,ids));
}
const uid = () => ++_uid;
const fmt  = n => { var v=+n; if(n===null||n===undefined||isNaN(v)||!isFinite(v)) return '0'; return Math.round(v).toLocaleString('en-IN'); };
const fd   = (n, d=1) => (+n||0).toFixed(d);
const esc  = s => { if(s===null||s===undefined) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); };
const today = () => new Date().toISOString().split('T')[0];

const gP   = (bid, pid) => { if(!bid||!pid) return 0; var v=DB.prices[bid+'_'+pid]; return (v!==undefined&&!isNaN(+v))?+v:0; };
const gB   = id => DB.brands.find(b => b.id === id);
const gPr  = id => DB.products.find(p => p.id === id);
const gBom = id => DB.boms.find(b => b.id === id);
const aB   = () => DB.brands.filter(b => b.on);

function brandsFor(pid) {
  const hasPrices = aB().filter(b => DB.prices[b.id + '_' + pid] !== undefined);
  return hasPrices.length ? hasPrices : aB().slice(0, 3);
}

function effRate(item) {
  if (!item) return 0;
  if (item.cr !== null && item.cr !== undefined && !isNaN(+item.cr)) return +item.cr;
  if (item.rate !== undefined && item.rate !== null && !isNaN(+item.rate) && +item.rate > 0) return +item.rate;
  var p = gP(item.bid, item.pid);
  return (p && !isNaN(p)) ? +p : 0;
}

function calcBld() {
  const _bld = (BLD.boms && BLD.boms.length) ? (BLD.boms[BLD.activeBom]||BLD.boms[0]) : {items:[],margin:20};
  const _items = _bld.items || BLD.items || [];
  let cost = 0;
  const rows = _items.map(it => {
    const rate = effRate(it);
    const tot  = rate * it.qty;
    cost += tot;
    return { ...it, rate, tot };
  });
  const sell = cost * (1 + BLD.margin / 100);
  const fr   = BLD.freight || 0;
  const oth  = BLD.other   || 0;
  const gstAmt = BLD.gst ? (sell + fr + oth) * 0.18 : 0;
  return { rows, cost, sell, fr, oth, gstAmt, final: sell + fr + oth + gstAmt };
}

function log(msg) {
  var now = new Date();
  var ts = now.toLocaleDateString('en-IN', { day:'2-digit', month:'short' }) + ', ' +
           now.toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' });
  DB.activity.unshift({ msg: msg, ts: ts });
  if (DB.activity.length > 100) DB.activity.splice(100);
}

let _toastT = null;
function toast(msg, dur, type) {
  dur = dur || 2400;
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('toast-success','toast-warning','toast-info');
  if(type==='success') el.classList.add('toast-success');
  else if(type==='warning') el.classList.add('toast-warning');
  else if(type==='info') el.classList.add('toast-info');
  el.style.background = type==='error'?'var(--R)':type==='success'?'var(--T)':'';
  el.classList.add('on');
  clearTimeout(_toastT);
  _toastT = setTimeout(function(){ el.classList.remove('on'); el.style.background=''; }, dur);
}

function catTag(c) {
  const m = {
    'DCDB':'tB', 'ACDB':'tT', 'ACDB+NVR':'tA',
    'COMBINER':'tG', 'SMB':'tG', 'JB':'tP',
    'HYBRID':'tA', 'SOLAR':'tA', 'DC':'tB', 'AC':'tT'
  };
  const key = Object.keys(m).find(k => c && c.toUpperCase().includes(k.toUpperCase()));
  return '<span class="tag '+(key?m[key]:'tA')+'">'+esc(c)+'</span>';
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
          var cost=t.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
          var mp=t.items.filter(function(i){return !gP(i.bid,i.pid);}).length;
          return '<div onclick="_tpPick(\''+t.id+'\')" style="padding:10px 12px;border:1.5px solid var(--bdr);border-radius:var(--r2);cursor:pointer;background:var(--s0)" '+
            'onmouseover="this.style.borderColor=\'var(--A)\';this.style.background=\'var(--Alt)\'" '+
            'onmouseout="this.style.borderColor=\'var(--bdr)\';this.style.background=\'var(--s0)\'">'+
            '<div style="font-size:10px;font-weight:700;text-transform:uppercase;color:var(--t3);margin-bottom:2px">'+esc(t.cat)+'</div>'+
            '<div style="font-size:13px;font-weight:700;color:var(--t0);line-height:1.3;margin-bottom:3px">'+esc(t.n)+'</div>'+
            '<div style="font-size:11px;color:var(--t2);margin-bottom:5px">'+esc(t.specs||'')+'</div>'+
            '<div style="font-size:12px;font-weight:700;color:var(--Adk)">₹'+fmt(cost)+(mp?' <span style="font-size:10px;color:var(--R)">('+mp+' unpriced)</span>':'')+'</div>'+
          '</div>';
        }).join('')+'</div></div>';
    }).join('');
  }
  window._tpPick=function(tid){
    var t=gBom(tid);if(!t)return;
    closeMo();
    newQuote();
    var e=newBomEntry(t.n);
    e.tmplId=tid;
    e.items=t.items.map(function(i){return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:null,mr:null,note:''};});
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

function newQuote() {
  BLD = {
    step: 1,
    tmplId: null,
    qno: autoQno(),
    date: today(),
    title: 'New Estimate',
    customer: '', project: '', site: '',
    items: [], boms: [], activeBom: 0,
    margin: CO.marginDefault||20,
    freight: 0, other: 0, gst: false, discount: 0,
    terms: CO.termsDefault||'70% Advance + 30% Before Dispatch',
    delivery: CO.deliveryDefault||'7-8 Working Days',
    validity: CO.validityDefault||'30 Days',
  };
  SND.play('quote');go('build');
}

function autoQno() {
  var pfx = (CO && CO.quotePrefx) ? CO.quotePrefx.trim() : 'Q';
  if (!pfx) pfx = 'Q';
  var max = 0;
  DB.quotes.forEach(function(q) {
    if (!q.qno) return;
    // Only count quotes with the SAME prefix to avoid counter pollution
    if (!q.qno.startsWith(pfx)) return;
    var num = parseInt(q.qno.slice(pfx.length), 10);
    if (!isNaN(num) && num > max) max = num;
  });
  return pfx + String(max + 1).padStart(3, '0');
}

/* ══════════════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════════════ */
let PAGE = 'dash', mTab = 'brands', pmFilter = '', pmBrand = '', qFilter = 'all', qSearch = '', invFilter = 'all', bomSearch = '', tmplSearch = '', qSortCol = 'savedAt', qSortDir = -1, qPage = 0;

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

function go(pg) {
  var _prevPage = PAGE;
  if (typeof closeNotes === 'function') closeNotes();
  PAGE = pg;
  // Update mobile bottom nav active state
  document.querySelectorAll('.mob-nav-btn').forEach(function(b){b.classList.remove('on');});
  var _mnb = document.getElementById('mnb-'+pg);
  if (_mnb) _mnb.classList.add('on');
  var _bcLabel = (typeof META!=='undefined'&&META[pg]&&META[pg][0])?META[pg][0]:pg.charAt(0).toUpperCase()+pg.slice(1);
  _bcPush(pg, _bcLabel);
  if(typeof _trackRecent==='function') _trackRecent(pg, _bcLabel);
  if(typeof _renderBookmarkBtn==='function') _renderBookmarkBtn(pg);
  document.querySelectorAll('.sni,.ni').forEach(n => n.classList.remove('on'));
  const ni = document.getElementById('sni-' + pg);
  if (ni) ni.classList.add('on');

  const [t, s] = META[pg] || [pg, ''];
  var _tw=document.getElementById('tbar-wrap');
  var _tbt=document.getElementById('tbt'); if(_tbt) _tbt.textContent = t;
  var _tbs=document.getElementById('tbs'); if(_tbs) _tbs.textContent = s;
  if(_tw) { _tw.style.display=(t)?'flex':'none'; }
  var _qc=document.getElementById('qcnt'); if(_qc) _qc.textContent = DB.quotes.length;
  var _pc2=document.getElementById('pcnt'); if(_pc2) _pc2.textContent = DB.purchases.length;
  var _ic=document.getElementById('icnt'); if(_ic) _ic.textContent = DB.invoices.length;

  const renders = { dash:rDash, build:rBuild, quotes:rQuotes, purchase:rPurchase, invoices:rInvoices, price:rPrice, masters:rMasters, pricelist:rPricelist, users:rManageUsers, companies:rManageCompanies, profile:rProfile, settings:_rAppSettings, customers:rCustomers };
  if (pg==='invoices' && _prevPage!=='invoices') invFilter = 'all';
  if (pg==='masters' && _prevPage!=='masters') bomSearch = '';
  document.getElementById('cnt').innerHTML = `<div class="fin">${(renders[pg]||rDash)()}</div>`;
  if(pg==='dash' && typeof drawDashCharts==='function') setTimeout(drawDashCharts, 60);
  _bcRender();

  const acts = {
    dash:     `<button class="bA" onclick="newQuote()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>New Estimate</button><button class="sm" onclick="exportQuotesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>CSV</button><button class="sm" onclick="showActivityLog()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1 10h3l2-7 3 14 3-10 2 3h5"/></svg></span>Activity</button><button class="sm bT" onclick="exportAllDataJSON()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M13 3a7 7 0 1 1-6 0M10 1v8"/></svg></span>Backup</button><button class="sm" onclick="importDataJSON()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 10a8 8 0 0 1 13.7-5.7L18 7M18 10a8 8 0 0 1-13.7 5.7L2 13M2 7h4M14 13h4"/></svg></span>Restore</button>`,
    build:    `<button class="bA sm no-print" onclick="saveQuoteNew()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 2h9l3 3v13H4z"/><rect x="7" y="13" width="6" height="5"/><path d="M7 2v5h6V2"/></svg></span>Save</button><button class="sm no-print" onclick="showMarginOptimizer()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="2.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4"/></svg></span>Optimize</button><button class="sm no-print" onclick="printWithBOMSelector()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/></svg></span>Print</button>`,
    quotes:   `<button class="bA sm" onclick="newQuote()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>New Quote</button><button class="sm bG" onclick="openTmplPicker()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="1"/><path d="M3 8h14M8 8v9"/></svg></span>Template</button><button class="sm" onclick="exportQuotesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    purchase: `<button class="sm" onclick="exportPurchaseCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    invoices: `<button class="sm" onclick="exportInvoicesCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    price:    `<button class="bA sm" onclick="addPriceMo()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add Price</button><button class="sm" onclick="exportPriceCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
    pricelist:`<button class="bA sm" onclick="printPricelist()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/></svg></span>Print</button><button class="sm bG" onclick="exportPricelistCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>CSV</button><button class="sm" onclick="openAddProductMo(null)"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="1"/><path d="M10 7v6M7 10h6"/></svg></span>Add Product</button><button class="sm bT" onclick="openCustomerPricelist()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h12M4 10h12M4 15h7"/></svg></span>Customer</button>`,
    masters:  `<button class="bA sm" id="m-addbtn"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add</button>`,
    customers:`<button class="bA sm" onclick="openAddCustomer()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 3v14M3 10h14"/></svg></span>Add Customer</button><button class="sm" onclick="exportCustomersCSV()"><span style="display:inline-flex;align-items:center;margin-right:4px"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 3v10M6 9l4 4 4-4M3 17h14"/></svg></span>Export CSV</button>`,
  };
    var _ta = document.getElementById('tbar-acts');
  if (_ta) { _ta.innerHTML = acts[pg] || ''; }
  var _sb=document.getElementById('tbar-set-btn');
  if(_sb) _sb.classList.toggle('active', pg==='profile');
  var _ug=document.getElementById('undoBtn');
  var _rg=document.getElementById('redoBtn');
  var _onBuild = (pg==='build');
  if(_ug) _ug.style.display = _onBuild ? '' : 'none';
  if(_rg) _rg.style.display = _onBuild ? '' : 'none';
  if(_onBuild) _refreshUndoUI();
  if (pg === 'masters') setTimeout(refreshMAdd, 50);
  setTimeout(initResize, 80);
  if (pg === 'dash') setTimeout(drawDashCharts, 120);
}



/* ══════════════════════════════════════════════════════
   DASHBOARD
══════════════════════════════════════════════════════ */

/* ─── ODOO-STYLE SEARCH BAR ─── */
function _osbHtml(cfg) {
  /* cfg = { id, val, placeholder, filters:[], groupBys:[], sortBys:[], activeFilters:[] } */
  var id   = cfg.id || 'osb';
  var val  = cfg.val || '';
  var ph   = cfg.placeholder || 'Search…';
  var afs  = cfg.activeFilters || [];
  var pills = afs.map(function(af) {
    return '<span class="osb-pill" onclick="'+af.remove+'">'+esc(af.label)+'<span class="osb-pill-close">×</span></span>';
  }).join('');
  var filterItems = (cfg.filters||[]).map(function(f) {
    return '<div class="osb-row" onclick="'+f.action+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h14M6 10h8M9 14h2"/></svg>'+
      '<span>'+esc(f.label)+'</span>'+(f.active?'<svg viewBox="0 0 20 20" fill="currentColor"><path d="M7 10l2 2 4-4" stroke="white" stroke-width="2" fill="none"/></svg>':'')+
    '</div>';
  }).join('');
  var groupItems = (cfg.groupBys||[]).map(function(g) {
    return '<div class="osb-row" onclick="'+g.action+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="16" height="4" rx="1"/><rect x="2" y="10" width="16" height="4" rx="1"/><rect x="2" y="16" width="10" height="2" rx="1"/></svg>'+
      '<span>'+esc(g.label)+'</span>'+
    '</div>';
  }).join('');
  var sortItems = (cfg.sortBys||[]).map(function(s) {
    return '<div class="osb-row" onclick="'+s.action+'">'+
      '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h12M6 10h8M8 14h4"/></svg>'+
      '<span>'+esc(s.label)+'</span>'+(s.active?'<span style="color:var(--A);font-size:11px">'+(s.dir==='asc'?'↑':'↓')+'</span>':'')+
    '</div>';
  }).join('');
  var dropdown = (filterItems||groupItems||sortItems) ? 
    '<div class="osb-dropdown" id="'+id+'-dd" style="display:none">'+
      (filterItems?'<div class="osb-dd-section"><div class="osb-dd-title">Filters</div>'+filterItems+'</div>':'') +
      (filterItems&&groupItems?'<div class="osb-sep"></div>':'')+
      (groupItems?'<div class="osb-dd-section"><div class="osb-dd-title">Group By</div>'+groupItems+'</div>':'') +
      (sortItems?(filterItems||groupItems?'<div class="osb-sep"></div>':'')+'<div class="osb-dd-section"><div class="osb-dd-title">Sort By</div>'+sortItems+'</div>':'') +
    '</div>' : '';
  return '<div class="act-filter-wrap" style="flex:1;min-width:200px">'+
    (afs.length?'<div class="act-filters mb2">'+pills+'</div>':'')+
    '<div class="osb-wrap" id="'+id+'">'+
      '<svg style="margin-left:9px;flex-shrink:0;color:var(--o-text3)" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="9" r="6"/><path d="M15 15l3 3"/></svg>'+
      '<input placeholder="'+ph+'" value="'+esc(val)+'" id="'+id+'-inp" '+
        'oninput="'+cfg.onInput+'" '+
        'onkeydown="if(event.key===\'Escape\'){this.value=\'\';'+cfg.onClear+'}" '+
        'onfocus="var dd=document.getElementById(\''+id+'-dd\');if(dd)dd.style.display=\'block\'" '+
        'onblur="setTimeout(function(){var dd=document.getElementById(\''+id+'-dd\');if(dd)dd.style.display=\'none\'},200)" '+
      '>'+
      (val?'<button class="osb-btn" style="padding:0 8px" title="Clear" onclick="'+cfg.onClear+'">×</button>':'') +
      (dropdown?'<div class="osb-divider"></div><button class="osb-btn" id="'+id+'-dd-btn" '+
        'onfocus="var dd=document.getElementById(\''+id+'-dd\');if(dd)dd.style.display=\'block\'" '+
        'onclick="var dd=document.getElementById(\''+id+'-dd\');if(dd)dd.style.display=dd.style.display===\'none\'?\'block\':\'none\'">'+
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
  var qv   = DB.quotes.reduce(function(s,q){return s+(q.final||q.sell||0);},0);
  var won  = DB.quotes.filter(function(q){return q.status==='won';});
  var sent = DB.quotes.filter(function(q){return q.status==='sent';});
  var wonV = won.reduce(function(s,q){return s+(q.final||q.sell||0);},0);
  var convRate = DB.quotes.length ? Math.round(won.length/DB.quotes.length*100) : 0;
  var avgDeal  = won.length ? Math.round(wonV/won.length) : 0;
  var pendingInvAmt = DB.invoices.filter(function(i){return i.status!=='paid';}).reduce(function(s,i){return s+i.amount;},0);
  var overdueInv = DB.invoices.filter(function(i){return i.status!=='paid';}).length;
  var avgM = DB.quotes.length ? DB.quotes.reduce(function(s,q){return s+q.margin;},0)/DB.quotes.length : 0;
  var ab   = aB();
  var filled = Object.keys(DB.prices).length;
  var poss   = DB.products.length * ab.length;
  var expiring = getExpiringQuotes ? getExpiringQuotes() : [];
  var _lostLen = DB.quotes.filter(function(q){return q.status==='lost';}).length;
  var winRate = (_lostLen + won.length) > 0 ? Math.round(won.length / (_lostLen + won.length) * 100) : 0;
  var invPending = DB.invoices.filter(function(i){return i.status!=='paid';}).length;
  var invPendingAmt = DB.invoices.filter(function(i){return i.status!=='paid';}).reduce(function(s,i){return s+i.amount;},0);

  var pipe = [
    {k:'draft',    l:'Draft',    ico:'D',  c:DB.quotes.filter(function(q){return q.status==='draft';}).length,    v:DB.quotes.filter(function(q){return q.status==='draft';}).reduce(function(s,q){return s+(q.final||q.sell||0);},0),    col:'var(--t2)'},
    {k:'sent',     l:'Sent',     ico:'', c:sent.length,   v:sent.reduce(function(s,q){return s+(q.final||q.sell||0);},0),                                                                                                                col:'var(--B)'},
    {k:'won',      l:'Won',      ico:'', c:won.length,    v:wonV,                                                                                                                                                          col:'var(--T)'},
    {k:'lost',     l:'Lost',     ico:'L',  c:_lostLen, v:DB.quotes.filter(function(q){return q.status==='lost';}).reduce(function(s,q){return s+(q.final||q.sell||0);},0), col:'var(--R)'},
    {k:'invoiced', l:'Invoiced', ico:'', c:DB.invoices.length, v:DB.invoices.reduce(function(s,i){return s+i.amount;},0),                                                                                                  col:'var(--P)'},
  ];

  return `
  <!-- KPI ROW -->
  <div class="gr4 kpi-grid stagger-in" style="margin-bottom:20px">
    <div class="kpi" onclick="go('quotes')" title="View all quotes" style="cursor:pointer">
      <div class="kpi-l">Total Quotes</div>
      <div class="kpi-v lg">${DB.quotes.length}</div>
      <div class="kpi-s">
        <span class="stat-chip">${sent.length} sent</span>
        <span class="stat-chip up">${won.length} won</span>
      </div>
    </div>
    <div class="kpi" onclick="go('quotes')" title="View pipeline" style="cursor:pointer">
      <div class="kpi-l">Pipeline Value</div>
      <div class="kpi-v" style="color:var(--T)">₹${fmt(qv)}</div>
      <div class="kpi-s" style="margin-top:2px">
        <span class="stat-chip">${DB.quotes.filter(function(q){return q.status!=='lost'&&q.status!=='invoiced';}).length} active</span>
      </div>
    </div>
    <div class="kpi" onclick="qFilter='won';go('quotes')" title="View won quotes" style="cursor:pointer">
      <div class="kpi-l">Won Revenue</div>
      <div class="kpi-v" style="color:var(--G)">₹${fmt(wonV)}</div>
      <div class="kpi-s">
        <span class="stat-chip up">${won.length} order${won.length!==1?'s':''}</span>
        <span class="stat-chip${winRate>=50?' up':''}" style="${winRate>=50?'':'background:var(--Rlt);color:var(--R)'}">${winRate}% win</span>
      </div>
    </div>
    <div class="kpi hl" onclick="go('quotes')" title="View quotes" style="cursor:pointer">
      <div class="kpi-l">Avg. Margin</div>
      <div class="kpi-v lg" style="color:var(--A)">${fd(avgM,1)}%</div>
      <div style="height:4px;background:var(--s3);border-radius:2px;margin-top:10px;overflow:hidden">
        <div style="height:100%;background:linear-gradient(90deg,var(--A),var(--Amd));border-radius:2px;width:${Math.min(avgM/50*100,100)}%;transition:width .6s cubic-bezier(.16,1,.3,1)"></div>
      </div>
    </div>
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
          <div class="pipe" onclick="qFilter='${pp.k}';go('quotes')">
            <div class="pipe-n" style="color:${pp.col}">${pp.c}</div>
            <div class="pipe-l">${pp.l}</div>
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
              return '<optgroup label="── '+cat+' ──">'+filtered.map(function(b){return '<option value="'+b.id+'">'+esc(b.n)+'</option>';}).join('')+'</optgroup>';
            }).join('')}
          </select>
        </div>
        <div class="gr2" style="gap:8px">
          <div>
            <span class="lbl">Brand</span>
            <select id="qs-b"><option value="">Default</option>${aB().map(function(b){return '<option value="'+b.id+'">'+esc(b.n)+'</option>';}).join('')}</select>
          </div>
          <div>
            <span class="lbl">Margin %</span>
            <input type="number" id="qs-m" min="5" max="80" class="finp tx-r" style="text-align:right" placeholder="${CO.marginDefault||20}" value="${CO.marginDefault||20}">
          </div>
        </div>
        <button class="bA" onclick="quickStart()" style="width:100%;justify-content:center;padding:9px"> Generate BOM &amp; Start</button>
        <div class="dv" style="margin:2px 0"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button class="sm" onclick="newQuote()" style="justify-content:center">Empty BOM</button>
          <button class="sm" onclick="go('quotes')" style="justify-content:center"> All Quotes</button>
          <button class="sm" onclick="go('price')" style="justify-content:center"> Prices</button>
          <button class="sm" onclick="go('masters')" style="justify-content:center"> Masters</button>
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
        <button class="sm bG" onclick="go('price')" style="margin-left:auto">Open </button>
      </div>
      ${[...new Set(DB.products.map(function(pp){return pp.cat;}))].map(function(cat){
        var pr=DB.products.filter(function(pp){return pp.cat===cat;});
        var act=Object.keys(DB.prices).filter(function(k){return pr.some(function(pp){return k.endsWith('_'+pp.id);});}).length;
        var tot=pr.length*ab.length;
        var pct=tot?(act/tot*100):0;
        return '<div class="mb3">'+
          '<div class="flex jb" style="font-size:12px;margin-bottom:5px">'+
            '<span class="fw6">'+cat+'</span>'+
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
        <button class="sm bG" onclick="go('quotes')">All </button>
      </div>
      ${DB.quotes.length ? `
      <div class="rt-wrap"><table>
        <thead><tr>
          <th style="width:100px">Quote</th>
          <th>Customer</th>
          <th style="width:110px;text-align:right">Sell ₹</th>
          <th style="width:90px">Status</th>
        </tr></thead>
        <tbody class="hov">
          ${DB.quotes.slice(0,6).map(function(q){return '<tr onclick="editQ('+q.id+')" style="cursor:pointer">'+
            '<td><span class="mono fw7 tx-A" style="font-size:12.5px">'+esc(q.qno)+'</span></td>'+
            '<td><div class="fw6" style="font-size:13px">'+esc(q.customer||'—')+'</div><div class="tx-xs tx-m">'+esc(q.title)+'</div></td>'+
            '<td class="mono tx-r fw7" style="color:var(--T);font-size:13px">₹'+fmt(q.final||q.sell)+'</td>'+
            '<td><span class="tag st-'+q.status+'">'+q.status+'</span></td>'+
          '</tr>';}).join('')}
        </tbody>
      </table></div></div>` :
      `<div class="empty" style="padding:32px 20px"><div class="empty-ico"></div><div class="fw6" style="font-size:13.5px">No quotes yet</div><button class="sm bA mt3" onclick="newQuote()">+ New Estimate</button></div>`}
    </div>
  </div>

  <!-- ANALYTICS + ACTIVITY -->
  <div class="gr2" style="gap:18px">
    <div class="card" style="overflow:hidden">
      <div style="padding:13px 18px;border-bottom:1px solid var(--bdr)">
        <span style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.07em"> Analytics</span>
      </div>
      <div style="padding:16px 18px;display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px">
        <div class="dash-chart-wrap card-link" onclick="go('quotes')" title="View all quotes">
          <div class="dash-chart-title">Pipeline by Value</div>
          <canvas id="cv-pipeline" width="300" height="130" role="img" aria-label="Pipeline chart"></canvas>
        </div>
        <div class="dash-chart-wrap card-link" onclick="qFilter='won';go('quotes')" title="View won quotes">
          <div class="dash-chart-title">Win Rate</div>
          <canvas id="cv-donut" width="130" height="130" role="img" aria-label="Win rate donut"></canvas>
        </div>
        <div class="dash-chart-wrap">
          <div class="dash-chart-title">Won (6mo)</div>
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
  var mgn = parseInt(document.getElementById('qs-m').value, 10);
  if (!tid) { toast(' Select a box type first'); return; }
  newQuote();
  BLD.margin = isNaN(mgn) ? (CO.marginDefault||20) : Math.max(0, Math.min(80, mgn));
  // Ensure at least one BOM entry for quickStart
  if(!BLD.boms||!BLD.boms.length) BLD.boms=[newBomEntry('BOM 1')];
  loadTmpl(tid);
  var qbom=activeBOM();
  if (bid && qbom) (qbom.items||[]).forEach(function(i){i.bid=bid;i.cr=null;});
  BLD.step = 2;
  go('build');
}

/* ══════════════════════════════════════════════════════
   BOM BUILDER
══════════════════════════════════════════════════════ */
function loadTmpl(id) {
  const t = gBom(id);
  if (!t) return;
  BLD.tmplId = id;
  if (BLD.boms&&BLD.boms.length) { var _b=BLD.boms[BLD.activeBom||0]||BLD.boms[0]; _b.tmplId=id; _b.name=t.n; _b.items=t.items.map(function(i){return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:null,mr:null,note:''};});}
  else { BLD.title=t.n; BLD.items=t.items.map(function(i){return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:null,note:''};});}
  log('Loaded template: ' + t.n);
}

function rBuild() {
  const s = BLD.step || 1;
  const {rows,cost,sell,fr,oth,gstAmt,final} = calcBld();
  const miss = rows.filter(r => r.rate === 0).length;
  const STEPS = ['Select Template','Configure BOM','Pricing & Terms','Review'];

  return `
  <div class="wiz">
    <div class="wiz-hdr"><div class="wiz-ttl"> Estimate Wizard — ${STEPS[s-1]}</div></div>
    <div class="wiz-steps">
      ${STEPS.map((txt,i)=>`
        <div class="ws${s===i+1?' active':s>i+1?' done':''}" onclick="stepNav(${i+1})">
          <div class="ws-num">${s>i+1?'✓':i+1}</div>
          <div class="ws-txt">${txt}</div>
        </div>${i<3?'<div class="ws-sep"></div>':''}`).join('')}
    </div>
  </div>

  <div id="wiz-body">
    ${s===1 ? rStep1() : s===2 ? rStep2(rows,miss,cost,sell,gstAmt,final,fr,oth) : s===3 ? rStep3(cost,sell,fr,oth,gstAmt,final) : rStep4(rows,cost,sell,fr,oth,gstAmt,final)}
  </div>

  <div class="flex ic jb mt4 no-print">
    ${s>1 ? `<button onclick="BLD.step=${s-1};go('build')">← Back</button>` : `<span></span>`}
    <div class="flex g2">
      ${s<4 ? `<button class="bA" onclick="stepNext(${s})">Continue </button>` : ''}
      ${s===4 ? `<button class="bA" onclick="saveQuoteNew()"> Save Quote</button><button class="bA" onclick="printWithBOMSelector()"> Print PDF</button>` : ''}
    </div>
  </div>`;
}

function stepPrev(current) {
  if (current <= 1) return;
  BLD.step = current - 1;
  go('build');
}
function stepNav(n) {
  if (n > 1 && !BLD.boms.some(function(b){return (b.items||[]).length>0;})) { toast(' Load a template or add items first'); return; }
  BLD.step = n;
  go('build');
}

function stepNext(current) {
  if (current === 1) {
    if (!BLD.boms.some(function(b){return (b.items||[]).length>0;})) { toast(' Select a template or add items'); return; }
    BLD.step = 2;
  } else {
    BLD.step = current + 1;
  }
  go('build');
}

// STEP 1 — Template Selection

function s1Select(id) {
  BLD.tmplId = id;
  go('build');
}

function _s1ApplyLegacy() {
  if (brand) BLD.items.forEach(i => { i.bid = brand; i.cr = null; });
  BLD.step = 2;
  go('build');
}

// STEP 2 — Configure BOM
function rStep2(rows, miss, cost, sell, gstAmt, final, fr, oth) {
  const ab = aB();
  const prodOpts = () => [...new Set(DB.products.map(p=>p.cat))].map(c=>
    `<optgroup label="${c}">${DB.products.filter(p=>p.cat===c).map(p=>`<option value="${p.id}">${esc(p.n)}</option>`).join('')}</optgroup>`
  ).join('');
  const brandOpts = () => ab.map(b=>`<option value="${b.id}">${esc(b.n)}</option>`).join('');

  return `
  <div style="display:grid;grid-template-columns:1fr 295px;gap:16px;align-items:start">
    <div>
      <div class="card mb3" style="padding:0;overflow:hidden">
        <div class="mo-section-hdr" style="padding:10px 16px 9px;border-bottom:1.5px solid var(--bd2)"><span class="mo-section-ico">&#x2699;</span><span class="mo-section-title">Quotation Details</span></div>
        <div style="padding:12px 16px 14px">
          <div class="gr2" style="gap:10px;margin-bottom:10px">
            <div>
              <span class="lbl" style="display:block;margin-bottom:4px">Quote No.</span>
              <input id="b-qno" class="finp" value="${esc(BLD.qno)}" oninput="BLD.qno=this.value">
            </div>
            <div>
              <span class="lbl" style="display:block;margin-bottom:4px">Date</span>
              <input type="date" id="b-dt" class="finp" value="${BLD.date}" oninput="BLD.date=this.value">
            </div>
          </div>
          <div style="margin-bottom:10px">
            <span class="lbl" style="display:block;margin-bottom:4px">Box / Product Title</span>
            <input id="b-ttl" class="finp" value="${esc(BLD.title)}" oninput="BLD.title=this.value" placeholder="e.g. DCDB 2IN2OUT MST 1000V">
          </div>
          <div class="gr2" style="gap:10px">
            <div>
              <span class="lbl" style="display:block;margin-bottom:4px">Customer</span>
              <input id="b-cust" class="finp" value="${esc(BLD.customer)}" placeholder="Customer name" oninput="BLD.customer=this.value">
            </div>
            <div>
              <span class="lbl" style="display:block;margin-bottom:4px">Project / Site</span>
              <input id="b-proj" class="finp" value="${esc(BLD.project)}" placeholder="Project name" oninput="BLD.project=this.value">
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="overflow:hidden">
        <div class="flex ic jb" style="padding:9px 13px;border-bottom:1.5px solid var(--bdr)">
          <div class="flex ic g2">
            <span class="fw7">Bill of Materials</span>
            <span class="tx-xs tx-m">${BLD.items.length} items</span>
            ${miss ? `<span class="tag tR"> ${miss} rate missing</span>` : (BLD.items.length?`<span class="tag tT">✓ All rates set</span>`:'')}
          </div>
          <div class="flex g2 ic">
            <select id="bb-b" style="font-size:12px;max-width:140px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:5px 8px;background:var(--sf);color:var(--t0);font-family:var(--ft)"><option value="">Batch Brand…</option>${brandOpts()}</select>
            <button class="sm" onclick="batchBrand()">Apply</button>
            <button class="sm" onclick="addRowNew()">+ Row</button>
            <button class="sm bR" onclick="clearBom()">Clear</button>
          </div>
        </div>

        ${BLD.items.length > 0 ? `
        <div style="overflow-x:auto">
        <table class="bom-t" id="bom-table">
          <thead><tr>
            <th style="width:22px">#</th>
            <th style="min-width:160px">Product</th>
            <th style="min-width:105px">Brand</th>
            <th style="width:58px;text-align:center">Qty</th>
            <th style="width:95px;text-align:right">Rate ₹</th>
            <th style="width:90px;text-align:right">Total ₹</th>
            <th style="min-width:90px">Note</th>
            <th style="width:30px"></th>
          </tr></thead>
          <tbody id="bom-tb">
          ${rows.map((r, i) => {
            const prod = gPr(r.pid);
            const isC  = (r.cr !== null && r.cr !== undefined);
            return `<tr id="btr${r.id}">
              <td style="color:var(--t3);font-size:11px">${i+1}</td>
              <td>
                <select style="min-width:155px;font-size:12.5px;font-weight:600;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:5px 8px;background:var(--sf);color:var(--t0);font-family:var(--ft)" onchange="onProd(${r.id},this.value)">
                  ${prodOpts().replace(`value="${r.pid}"`, `value="${r.pid}" selected`)}
                </select>
                <div style="font-size:9.5px;color:var(--t3);padding:1px 4px">${prod?esc(prod.spec):''}</div>
              </td>
              <td>
                <select id="bbr${r.id}" style="border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:5px 8px;background:var(--sf);color:var(--t0);font-family:var(--ft);font-size:12.5px" onchange="onBrand(${r.id},this.value)">
                  ${ab.map(b=>`<option value="${b.id}"${r.bid===b.id?' selected':''}>${esc(b.n)}</option>`).join('')}
                </select>
              </td>
              <td><input type="number" min="0" value="${r.qty}" style="width:52px;text-align:center" id="bqt${r.id}" onchange="onQty(${r.id},+this.value)"></td>
              <td style="text-align:right">
                <div class="flex ic g1" style="justify-content:flex-end">
                  <input type="number" min="0" value="${r.rate}" id="brt${r.id}" class="${isC?'cr':''}" style="width:72px;text-align:right;font-size:12.5px" onchange="onRate(${r.id},+this.value)" title="${isC?'Custom rate — click ↺ to reset':'From Price Master'}">
                  ${isC ? `<span class="rate-reset" onclick="resetRate(${r.id})" title="Reset to Price Master">↺</span>` : ''}
                </div>
              </td>
              <td class="mono fw6 tx-r" id="btot${r.id}" style="color:${r.rate===0?'var(--R)':'var(--t0)'}">₹${fmt(r.tot)}</td>
              <td><input value="${esc(r.note||'')}" placeholder="Note…" style="font-size:11.5px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:4px 8px;background:var(--sf);color:var(--t0);font-family:var(--ft)" onchange="onNote(${r.id},this.value)"></td>
              <td><button class="xs bR" onclick="delRow(${r.id})"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg></button></td>
            </tr>`;
          }).join('')}
          </tbody>
        </table>
        </div>
        <button class="add-row-btn" onclick="addRowNew()">+ Add Component Row</button>
        ` : `<div class="empty" style="padding:32px">
          <div class="empty-ico"></div>
          <div class="fw6">No components yet</div>
          <div class="tx-sm mt2">Go back to Step 1 to load a template, or add rows manually</div>
          <button class="sm mt3" onclick="addRowNew()">+ Add First Row</button>
        </div>`}
      </div>
    </div>

    <!-- SUMMARY PANEL -->
    <div class="sum">
      <div class="fw7 tx-sm mb1">Cost Summary</div>
      <div class="sum-row"><span class="tx-m tx-sm">Landing Cost</span><span class="sum-v" id="sc">₹${fmt(cost)}</span></div>
      <div class="sum-row tx-sm"><span class="tx-m">Margin (${BLD.margin}%)</span><span class="sum-v tx-A" id="sm2">+ ₹${fmt(sell-cost)}</span></div>
      <div class="dv"></div>
      <div class="sum-row"><span class="fw6 tx-sm">Selling Price</span><span class="sum-v tx-T fw6" id="ss">₹${fmt(sell)}</span></div>
      <div class="sum-row tx-sm">
        <span class="flex ic g2"><input type="checkbox" id="gst-c" ${BLD.gst?'checked':''} onchange="BLD.gst=this.checked;updSumNew()"><label for="gst-c" style="cursor:pointer">GST 18%</label></span>
        <span class="sum-v tx-xs" id="sg">₹${fmt(gstAmt)}</span>
      </div>
      <div class="sum-total">
        <span class="fw7">FINAL</span>
        <span class="sum-v" id="sf">₹${fmt(final)}</span>
      </div>
      <div class="lbl mt3">Profit Margin</div>
      <div class="mg-row">
        <input type="range" id="mg-rng" min="5" max="60" value="${BLD.margin}" oninput="BLD.margin=+this.value;document.getElementById('mg-val').textContent=this.value+'%';updSumNew()">
        <div class="mg-val" id="mg-val">${BLD.margin}%</div>
      </div>
      <div class="flex jb tx-xs tx-m"><span>5%</span><span>20%</span><span>40%</span><span>60%</span></div>
      ${miss ? `<div style="background:var(--Rlt);border:1.5px solid var(--Rmd);border-radius:var(--r2);padding:10px;margin-top:4px">
        <div class="tx-xs fw7" style="color:var(--R);mb-2"> ${miss} item${miss>1?'s':''} missing price</div>
        <div class="tx-xs" style="color:var(--R)">Set rates manually in the table, or open Price Matrix</div>
        <button class="xs bR mt2" onclick="go('price')"> Price Matrix</button>
      </div>` : ''}
      ${rBreak(rows)}
    </div>
  </div>`;
}

function rBreak(rows) {
  if (!rows || !rows.length) return '';
  const cats = {};
  rows.forEach(r => { const p=gPr(r.pid); const c=p?p.cat:'Other'; cats[c]=(cats[c]||0)+r.tot; });
  const tot = Object.values(cats).reduce((a,b)=>a+b,0);
  if (!tot) return '';
  const cols = ['#c8700a','#0b6960','#1848a0','#6b21a8','#0e7490','#b31818'];
  return `<div class="dv"></div><div class="tx-xs fw7 tx-m mb2">COST BREAKDOWN</div>
  ${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v],i)=>`<div class="br-r">
    <div style="width:7px;height:7px;border-radius:50%;background:${cols[i%cols.length]};flex-shrink:0"></div>
    <div class="f1 tx-xs" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c}</div>
    <div class="br-bar"><div class="br-fill" style="width:${(v/tot*100).toFixed(0)}%;background:${cols[i%cols.length]}"></div></div>
    <div class="mono" style="font-size:11px;min-width:58px;text-align:right">₹${fmt(v)}</div>
  </div>`).join('')}`;
}

// BOM ROW EVENT HANDLERS (partial DOM update — no full re-render)
function onQty(id, val) {
  const it = BLD.items.find(i=>i.id===id); if(!it) return;
  it.qty = val;
  const rate = effRate(it), tot = rate * val;
  const te = document.getElementById('btot'+id);
  if (te) { te.textContent = '₹'+fmt(tot); te.style.color = rate===0?'var(--R)':'var(--t0)'; }
  updSumNew();
}

function onRate(id, val) {
  const it = BLD.items.find(i=>i.id===id); if(!it) return;
  val = Math.max(0, +val || 0);
  it.cr = val;
  const tot = val * it.qty;
  const re = document.getElementById('brt'+id);
  if (re) re.classList.add('cr');
  const te = document.getElementById('btot'+id);
  if (te) { te.textContent = '₹'+fmt(tot); te.style.color = val===0?'var(--R)':'var(--t0)'; }
  updSumNew();
}

function resetRate(id) {
  const it = BLD.items.find(i=>i.id===id); if(!it) return;
  it.cr = null;
  const rate = gP(it.bid, it.pid), tot = rate * it.qty;
  const re = document.getElementById('brt'+id);
  if (re) { re.value = rate; re.classList.remove('cr'); }
  const te = document.getElementById('btot'+id);
  if (te) { te.textContent = '₹'+fmt(tot); te.style.color = rate===0?'var(--R)':'var(--t0)'; }
  updSumNew();
  toast('↺ Rate reset to Price Master');
}

function onNote(id, val) {
  const it = BLD.items.find(i=>i.id===id); if(it) it.note = val;
}

function onBrand(id, bid) {
  var _b = activeBOM();
  var it = (_b && _b.items ? _b.items : []).find(function(i){ return i.id===id; });
  if (!it) return;
  it.bid = bid; it.cr = null;
  var rate = gP(bid, it.pid), tot = rate * it.qty;
  var re = document.getElementById('brt'+id);
  if (re) { re.value = rate; re.classList.remove('cr'); }
  var te = document.getElementById('btot'+id);
  if (te) { te.textContent = '₹'+fmt(tot); te.style.color = rate===0?'var(--R)':'var(--t0)'; }
  updSumNew();
}


function updSum() {
  const {cost,sell,gstAmt,final} = calcBld();
  const q = id => document.getElementById(id);
  if(q('sc')) q('sc').textContent = '₹'+fmt(cost);
  if(q('sm2')) q('sm2').textContent = '+ ₹'+fmt(sell-cost);
  if(q('ss')) q('ss').textContent = '₹'+fmt(sell);
  if(q('sg')) q('sg').textContent = '₹'+fmt(gstAmt);
  if(q('sf')) q('sf').textContent = '₹'+fmt(final);
  // Step 3 fields
  if(q('s3-sell')) q('s3-sell').textContent = '₹'+fmt(sell);
  if(q('s3-final')) q('s3-final').textContent = '₹'+fmt(final);
}

function addRow() {
  BLD.items.push({id:uid(), pid:'misc', bid:'branded', qty:1, cr:null, note:''});
  go('build');
}
function delRow(id) { BLD.items = BLD.items.filter(i=>i.id!==id); go('build'); }
function clearBom() { if(!BLD.items.length||confirm('Clear all BOM rows?')) { BLD.items=[]; go('build'); } }
function batchBrand() {
  const sel = document.getElementById('bb-b');
  if(!sel||!sel.value) { toast(' Select a brand first'); return; }
  BLD.items.forEach(i => { i.bid=sel.value; i.cr=null; });
  go('build');
  toast('✓ Brand applied to all rows');
}

// STEP 3 — Pricing & Terms

// STEP 4 — Review & Save
function rStep4(rows, cost, sell, fr, oth, gstAmt, final) {
  return `
  <div class="card" style="overflow:hidden;margin-bottom:14px">
    <div style="background:var(--t0);padding:18px 22px;color:#fff">
      <div class="flex ic jb">
        <div><div style="font-size:20px;font-weight:800;color:var(--Amd)">+esc(CO.name||'MY SOLAR')+'</div><div style="font-size:11px;color:rgba(255,255,255,.35);margin-top:2px">Box Estimator 360"+(CO.city?'  '+CO.city:'')+"</div></div>
        <div style="text-align:right"><div style="font-size:15px;font-weight:700;letter-spacing:.08em">QUOTATION</div><div class="mono" style="color:var(--Amd);font-size:13px;margin-top:3px">${esc(BLD.qno)}</div><div style="font-size:11px;color:rgba(255,255,255,.4);margin-top:2px">${BLD.date}</div></div>
      </div>
      <div class="flex g4 mt3 fw">
        ${[['Customer',BLD.customer],['Project',BLD.project],['Product',BLD.title],['Validity',BLD.validity]].map(([l,v])=>
          `<div><div style="font-size:9.5px;color:rgba(255,255,255,.35);font-weight:700;text-transform:uppercase;letter-spacing:.05em">${l}</div><div style="font-size:13px;font-weight:600">${esc(v||'—')}</div></div>`
        ).join('')}
      </div>
    </div>
    <div style="overflow-x:auto">
    <table>
      <thead><tr><th style="width:24px">#</th><th>Component</th><th>Specification</th><th style="width:90px">Brand</th><th style="width:46px;text-align:center">Qty</th><th style="width:80px;text-align:right">Rate ₹</th><th style="width:85px;text-align:right">Total ₹</th><th>Note</th></tr></thead>
      <tbody class="hov">
      ${rows.map((r,i)=>{const p=gPr(r.pid),b=gB(r.bid);
        return`<tr><td class="tx-xs tx-m">${i+1}</td><td class="fw6 tx-sm">${p?esc(p.n):r.pid}</td>
          <td class="tx-xs tx-m">${p?esc(p.spec):''}</td><td class="tx-sm">${b?esc(b.n):r.bid}</td>
          <td style="text-align:center">${r.qty}</td>
          <td class="mono tx-r">₹${fmt(r.rate)}</td>
          <td class="mono tx-r fw6">₹${fmt(r.tot)}</td>
          <td class="tx-xs tx-m">${esc(r.note||'')}</td>
        </tr>`;
      }).join('')}
      </tbody>
    </table>
    </div>
    <div style="padding:14px 22px;background:var(--s2);border-top:1.5px solid var(--bdr)">
      <div style="max-width:280px;margin-left:auto">
        ${[['Landing Cost',fmt(cost)],['Freight',fmt(fr)],['Other',fmt(oth)],['Margin ('+BLD.margin+'%)',fmt(sell-cost)]].filter(r=>+r[1].replace(/,/g,'')>0).map(([l,v])=>`
          <div class="flex jb mb1 tx-sm"><span class="tx-m">${l}</span><span class="mono">₹${v}</span></div>`).join('')}
        <div class="flex jb mb1" style="border-top:1px solid var(--bdr);padding-top:6px"><span class="fw6">Selling (ex-GST)</span><span class="mono fw6 tx-T">₹${fmt(sell+fr+oth)}</span></div>
        ${BLD.gst?`<div class="flex jb mb1 tx-sm"><span class="tx-m">GST 18%</span><span class="mono">₹${fmt(gstAmt)}</span></div>`:''}
        <div style="background:var(--Alt);border:1.5px solid var(--Amd);border-radius:var(--r);padding:8px 12px;display:flex;justify-content:space-between;align-items:center;margin-top:4px">
          <span class="fw7" style="color:var(--Adk)">FINAL</span>
          <span class="mono fw7" style="color:var(--A);font-size:17px">₹${fmt(final)}</span>
        </div>
      </div>
    </div>
    <div style="padding:10px 22px;border-top:1px solid var(--bdr)" class="tx-xs tx-m">
      <b>Payment:</b> ${esc(BLD.terms)} &nbsp;|&nbsp; <b>Delivery:</b> ${esc(BLD.delivery)} &nbsp;|&nbsp; <b>Validity:</b> ${esc(BLD.validity)}
    </div>
  </div>`;
}

// Save + Print
function saveQuote() {
  if (!BLD.items.length) { toast(' BOM is empty — add components first'); return; }
  const {cost,sell,fr,oth,gstAmt,final} = calcBld();
  const q = {
    id: uid(), qno: BLD.qno, title: BLD.title, customer: BLD.customer,
    project: BLD.project, site: BLD.site||'', date: BLD.date,
    items: JSON.parse(JSON.stringify(BLD.items)),
    margin: BLD.margin, freight: fr, other: oth, gst: BLD.gst,
    terms: BLD.terms, delivery: BLD.delivery, validity: BLD.validity,
    cost, sell: sell+fr+oth, gstAmt, final, status: 'draft',
    saved: new Date().toISOString()
  };
  DB.quotes.unshift(q);
  document.getElementById('qcnt').textContent = DB.quotes.length;
  log('Quote saved: ' + q.qno + ' — ' + (q.customer||'Customer') + ' — ₹' + fmt(q.sell));
  SND.play('save');toast('✓ Quote ' + q.qno + ' saved');
  // auto-increment for next
  const m = BLD.qno.match(/(\d+)$/);
  if (m) BLD.qno = BLD.qno.replace(m[0], String(+m[0]+1).padStart(m[0].length,'0'));
}

function printQuote() {
  var all  = calcAllBoms();
  var bsums = all.bomSummaries || [];
  var indices = bsums.map(function(_,i){return i;});
  printQuoteNew(indices, true);
}


/* ══════════════════════════════════════════════════════
   QUOTES
══════════════════════════════════════════════════════ */
const STATUSES = ['draft','sent','won','lost','invoiced'];
const ST_COL   = {draft:'st-draft',sent:'st-sent',won:'st-won',lost:'st-lost',invoiced:'st-invoiced',paid:'st-paid'};

function _rQuotesKanban(){
  var statuses=['Draft','Sent','Won','Lost','Invoiced'];
  var clrs={Draft:'#86868b',Sent:'var(--B)',Won:'var(--G)',Lost:'var(--R)',Invoiced:'var(--P)'};
  var cols={}; statuses.forEach(function(s){cols[s]=[];});
  DB.quotes.forEach(function(q){var st=q.status||'Draft';if(cols[st])cols[st].push(q);else cols['Draft'].push(q);});
  var colsH=statuses.map(function(s){
    var cards=cols[s].map(function(q){
      return '<div class="kn-card" data-qid="'+q.id+'" style="background:var(--sf);border-radius:var(--ui-r2);border:1px solid var(--bd2);padding:12px 14px;margin-bottom:8px;cursor:pointer">'+
        '<div style="font-weight:700;font-size:13px;color:var(--t0);margin-bottom:3px">'+esc(q.qno||'-')+'</div>'+
        '<div style="font-size:12px;color:var(--t2);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-bottom:6px">'+esc(q.title||'Untitled')+'</div>'+
        (q.customer?'<div style="font-size:11.5px;color:var(--t3);margin-bottom:6px">&#x1F464; '+esc(q.customer)+'</div>':'')+
        '<div style="display:flex;justify-content:space-between">'+
          '<span style="font-size:13px;font-weight:700;color:var(--A)">&#x20B9;'+fmt(q.total||0)+'</span>'+
          '<span style="font-size:10px;color:var(--t3)">'+((q.date||'').slice(5))+'</span>'+
        '</div></div>';
    }).join('');
    return '<div style="min-width:200px;flex:1">'+
      '<div style="display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:var(--ui-r2);background:var(--s2);margin-bottom:10px">'+
      '<span style="width:9px;height:9px;border-radius:50%;background:'+clrs[s]+';display:inline-block"></span>'+
      '<span style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--t2)">'+s+'</span>'+
      '<span style="font-size:11px;color:var(--t3);margin-left:auto">'+cols[s].length+'</span></div>'+
    cards+'</div>';
  }).join('');
  return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:14px">'+
    '<button class="sm" onclick="qKanban=false;go(\'quotes\')">&#x2630; List</button>'+
    '<button class="sm" style="background:var(--A);color:#fff" onclick="qKanban=true;go(\'quotes\')">&#x2609; Kanban</button>'+
    '</div><div style="display:flex;gap:12px;overflow-x:auto;padding-bottom:16px">'+colsH+'</div>';
}
function rQuotes() {
  if(typeof qKanban!=='undefined'&&qKanban) return _rQuotesKanban();
  var f = qFilter;
  var _qs = (typeof qSearch !== 'undefined') ? qSearch.toLowerCase().trim() : '';
  var _qSortCol = (typeof qSortCol!=='undefined') ? qSortCol : 'savedAt';
  var _qSortDir = (typeof qSortDir!=='undefined') ? qSortDir : -1;
  var _qPage    = (typeof qPage!=='undefined')    ? qPage    : 0;
  var _qPSz = 25;
  var list = (f==='all' ? DB.quotes : DB.quotes.filter(function(q){return q.status===f;}))
    .filter(function(q){
      if (!_qs) return true;
      return [q.qno,q.customer,q.project,q.title,q.site,q.status].join(' ').toLowerCase().includes(_qs);
    })
    .sort(function(a,b){
      var av=a[_qSortCol]||0, bv=b[_qSortCol]||0;
      return _qSortDir*(av<bv?-1:av>bv?1:0);
    });
  var totV = list.reduce(function(s,q){return s+(q.final||q.sell||0);},0);
  var totalPages = Math.max(1,Math.ceil(list.length/_qPSz));
  var _qSel = (typeof window._qSel!=='undefined') ? window._qSel : new Set();
  _qPage = Math.min(_qPage, totalPages-1);
  var pageList = list.slice(_qPage*_qPSz, (_qPage+1)*_qPSz);
  var _ea = rExpiryAlerts();

  return (_ea||'') + `
  <div class="flex ic g2 mb3" style="flex-wrap:wrap">
    <input placeholder=" Search quotes…"
      value="${esc(typeof qSearch!=='undefined'?qSearch:'')}"
      oninput="qSearch=this.value;clearTimeout(_qSrchT);_qSrchT=setTimeout(function(){go('quotes');},180)" onkeydown="if(event.key==='Escape'){qSearch='';this.value='';go('quotes');}"
      style="width:220px;flex-shrink:0;padding:8px 12px;border:1.5px solid var(--bdr);border-radius:8px;font-size:13px;font-family:var(--ft);background:var(--sf);color:var(--t0)" autocomplete="off" spellcheck="false">
    <div class="flex g1" style="flex-wrap:wrap">
      ${['all',...STATUSES].map(function(s){
        var cnt = s==='all' ? DB.quotes.length : DB.quotes.filter(function(q){return q.status===s;}).length;
        return '<button class="sm'+(qFilter===s?' on':'')+'" onclick="qFilter=\''+s+'\';go(\'quotes\')">'
          +s.charAt(0).toUpperCase()+s.slice(1)+' ('+cnt+')</button>';
      }).join('')}
    </div>
    <div class="act-btns" style="margin-left:auto">
      <span class="tx-xs tx-m">${list.length} quote${list.length!==1?'s':''}</span>
      <span class="tag tT mono fw7" style="font-size:13px">₹${fmt(totV)}</span>
    </div>
  </div>

  ${list.length===0 ? `<div class="empty card p4">
      <div class="empty-ico"></div>
      <div class="fw6">${f!=='all'||_qs?'No matching quotes':'No quotes yet'}</div>
      ${_qs?'<div class="tx-sm mt2">No results for <b>'+esc(_qs)+'</b></div>':''}
      <button class="sm bA mt3" onclick="newQuote()">+ New Estimate</button>
    </div>` : `
  <div class="rt-wrap">
  <table>
    <thead><tr>
      <th style="width:105px;cursor:pointer" onclick="qSortCol='qno';qSortDir*=-1;qPage=0;go('quotes')">Quote # ${qSortCol==='qno'?(qSortDir>0?' \u25B2':' \u25BC'):''}</th>
      <th style="width:160px;cursor:pointer" onclick="qSortCol='customer';qSortDir*=-1;qPage=0;go('quotes')">Customer ${qSortCol==='customer'?(qSortDir>0?' \u25B2':' \u25BC'):''}</th>
      <th>Title</th>
      <th style="width:96px;cursor:pointer" onclick="qSortCol='savedAt';qSortDir*=-1;qPage=0;go('quotes')">Date ${qSortCol==='savedAt'?(qSortDir>0?' \u25B2':' \u25BC'):''}</th>
      <th style="width:110px;text-align:right;cursor:pointer" onclick="qSortCol='final';qSortDir*=-1;qPage=0;go('quotes')">Amount \u20b9 ${qSortCol==='final'?(qSortDir>0?' \u25B2':' \u25BC'):''}</th>
      <th style="width:72px;text-align:right">Margin</th>
      <th style="width:52px;text-align:right">Disc</th>
      <th style="width:100px">Status</th>
      <th style="width:150px">Actions</th>
    </tr></thead>
    <tbody id="pm-tbody">
    ${pageList.map(function(q){return `<tr class="hov" data-qid="${q.id}">
      <td>
        <span class="mono fw7 tx-A" style="font-size:13px">${esc(q.qno)}</span>
        ${expiryBadge(q)}
      </td>
      <td>
        <div class="fw6" style="font-size:13px">${esc(q.customer||'—')}</div>
        <div class="tx-xs tx-m">${esc(q.project||'')}</div>
      </td>
      <td style="font-size:13px">${esc(q.title)}</td>
      <td style="font-size:12px;color:var(--t2)">${q.date}</td>
      <td class="mono tx-r fw7" style="font-size:13px;color:var(--T)">₹${fmt(q.final||q.sell)}</td>
      <td class="mono tx-r" style="font-size:12.5px;color:var(--A);font-weight:600">${q.margin}%</td>
      <td class="mono tx-r" style="font-size:11.5px;color:var(--t3)">${q.discount?q.discount+"%":"—"}</td>
      <td>
        <select class="tag ${ST_COL[q.status]||'st-draft'}"
          style="border:none;background:transparent;font-size:11px;font-weight:700;cursor:pointer;padding:2px 0"
          onchange="updQSt(${q.id},this.value)">
          ${STATUSES.map(function(s){return '<option value="'+s+'"'+(q.status===s?' selected':'')+'>'+s+'</option>';}).join('')}
        </select>
      </td>
      <td>
        <div class="flex g1">
          <button class="xs" onclick="editQ(${q.id})" title="Edit"><svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14.5 2.5l3 3L6 17H3v-3z"/></svg></button>
          <button class="xs bT" onclick="printQ(${q.id})" title="Print"></button>
          <button class="xs" onclick="shareQuote(${q.id})" title="Share"></button>
          <button class="xs" onclick="cloneQuote(${q.id})" title="Clone"></button>
          <button class="xs" onclick="openNotes(${q.id})" title="Notes"></button>
          <button class="xs" onclick="genPur(${q.id})" title="Purchase"></button>
          ${q.status==='won'?'<button class="xs bB" onclick="createInv('+q.id+')" title="Invoice"></button>':''}
          <button class="xs bR" onclick="delQ(${q.id})" title="Delete"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg></button>
        </div>
      </td>
    </tr>`;}).join('')}
    </tbody>
  </table>
  </div>
  ${totalPages>1 ? `<div style="display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;background:var(--bg2);border-top:1px solid var(--bd2)">
    <button class="sm" onclick="qPage=Math.max(0,qPage-1);go('quotes')" ${_qPage===0?'disabled':''}>&#x2039; Prev</button>
    <span style="font-size:12px;color:var(--t2)">${_qPage+1} of ${totalPages} &nbsp;&bull;&nbsp; ${list.length} quotes</span>
    <button class="sm" onclick="qPage=Math.min(totalPages-1,qPage+1);go('quotes')" ${_qPage>=totalPages-1?'disabled':''}>Next &#x203A;</button>
  </div>` : ''}
  `}`;
}


function updQSt(id, st) {
  const q = DB.quotes.find(q=>q.id==id); if(!q) return;
  var oldSt = q.status;
  q.status = st;
  log('Quote ' + q.qno + ': ' + oldSt + '  ' + st);
  (st==='won'?toast(' '+q.qno+' WON! Great work', 3000, 'success'):st==='lost'?toast(q.qno+' marked lost', 2800, 'error'):toast('✓ '+q.qno+'  '+st));
  persistDB();
  var qc = document.getElementById('qcnt'); if(qc) qc.textContent = DB.quotes.length;
  var _ic2=document.getElementById('icnt'); if(_ic2) _ic2.textContent = DB.invoices.length;
  // Refresh expiry alert banner if it exists (status change may clear it)
  var ea = document.querySelector('.expiry-alert');
  if (ea) {
    var newAlert = rExpiryAlerts();
    ea.outerHTML = newAlert || '';
  }
  if (st==='won') {
    var hasInv = DB.invoices.some(function(i){return i.qid==id;});
    if (!hasInv) setTimeout(function(){
      toast(' Click  on the quote to generate an invoice', 3500);
    }, 3200);
  }
  if (PAGE === 'quotes') { setTimeout(function(){ go('quotes'); }, 200); }
  if (PAGE === 'dash')   { setTimeout(function(){ go('dash');   }, 200); }
}

function editQ(id) {
  const q = DB.quotes.find(q=>q.id==id); if(!q) return;
  BLD = {
    step:2, tmplId:q.bomId||null, qno:q.qno, date:q.date, title:q.title,
    customer:q.customer, project:q.project, site:q.site||'',
    items:JSON.parse(JSON.stringify(q.items)),
    margin:q.margin, freight:q.freight||0, other:q.other||0, gst:q.gst,
    terms:q.terms, delivery:q.delivery, validity:q.validity,
  };
  go('build');
}

function delQ(id) {
  var q = DB.quotes.find(function(x){return x.id==id;});
  if (!q) return;
  var invCount = DB.invoices.filter(function(i){return i.qid==id;}).length;
  var purCount = DB.purchases.filter(function(p){return p.qid===id;}).length;
  var msg = 'Delete quote ' + q.qno + '?';
  if (invCount) msg += '\n Also deletes ' + invCount + ' invoice(s).';
  if (purCount) msg += '\n Also deletes ' + purCount + ' purchase list(s).';
  if (!confirm(msg)) return;
  DB.quotes    = DB.quotes.filter(function(x){return String(x.id)!==String(id);});
  DB.invoices  = DB.invoices.filter(function(i){return String(i.qid)!==String(id);});
  DB.purchases = DB.purchases.filter(function(p){return String(p.qid)!==String(id);});
  var qc = document.getElementById('qcnt');
  if (qc) qc.textContent = DB.quotes.length;
  var ic = document.getElementById('icnt');
  if (ic) ic.textContent = DB.invoices.length;
  var pc = document.getElementById('pcnt');
  if (pc) pc.textContent = DB.purchases.length;
  log('Deleted quote ' + q.qno);
  persistDB();
  go('quotes');
}

function printQ(id) {
  var q = DB.quotes.find(function(x){return x.id==id;}); if(!q) return;
  var prev = JSON.parse(JSON.stringify(BLD));
  var boms = q.boms && q.boms.length
    ? JSON.parse(JSON.stringify(q.boms))
    : [{id:'b1', name: q.title||'Items', items: JSON.parse(JSON.stringify(q.items||[]))}];
  BLD = Object.assign({}, BLD, q, {boms: boms, step:3,
    margin: q.margin||20, freight: q.freight||0, other: q.other||0,
    gst: q.gst||false, discount: q.discount||0,
    terms: q.terms||BLD.terms, delivery: q.delivery||BLD.delivery,
    validity: q.validity||BLD.validity
  });
  var indices = boms.map(function(_,i){return i;});
  printQuoteNew(indices, false);
  BLD = prev;
}

/* ══════════════════════════════════════════════════════
   PURCHASE
══════════════════════════════════════════════════════ */
function editInv(invId) {
  var inv = DB.invoices.find(function(i){return String(i.id)===String(invId);});
  if (!inv) return;
  openMo('Edit Invoice ' + inv.no,
    '<div class="mo-field-group">'+
    '<div class="mo-field-row"><span class="mo-field-lbl req">Invoice Amount ₹</span>'+
      '<div class="mo-field-val"><input type="number" id="ei-amt" value="'+inv.amount+'" min="0" style="text-align:right"></div></div>'+
    '<div class="mo-field-row"><span class="mo-field-lbl">Paid Amount ₹</span>'+
      '<div class="mo-field-val"><input type="number" id="ei-paid" value="'+(inv.paidAmt||0)+'" min="0" style="text-align:right"></div></div>'+
    '<div class="mo-field-row"><span class="mo-field-lbl">Due Date</span>'+
      '<div class="mo-field-val"><input type="date" id="ei-due" value="'+(inv.dueDate||'')+'" onchange="inv.dueDate=this.value;persistDB()"></div></div>'+
    '<div class="mo-field-row"><span class="mo-field-lbl">Note / Remarks</span>'+
      '<div class="mo-field-val"><input id="ei-note" value="'+esc(inv.note||'')+'" placeholder="Payment ref, cheque no."></div></div>'+
  '</div>',
    function() {
      var amt  = +document.getElementById('ei-amt').value  || inv.amount;
      var paid = +document.getElementById('ei-paid').value || 0;
      inv.amount  = amt;
      inv.paidAmt = paid;
      var dueEl   = document.getElementById('ei-due'); if (dueEl && dueEl.value) inv.dueDate = dueEl.value;
      inv.note    = document.getElementById('ei-note').value;
      if (paid >= amt) inv.status = 'paid';
      else if (paid > 0) inv.status = 'partial';
      else inv.status = 'unpaid';
      log('Invoice ' + inv.no + ' updated \u20b9' + fmt(amt) + ' paid \u20b9' + fmt(paid));
      persistDB();
      toast('\u2713 Invoice updated');
      go('invoices');
    }
  );
  setTimeout(function(){ var mb=document.querySelector('.mo-bx'); if(mb) mb.style.maxWidth='440px'; }, 30);
}

function genPur(qid) {
  const q = DB.quotes.find(q=>q.id==qid); if(!q) return;
  if(q.status==='draft'||q.status==='lost'){if(!confirm('Generate PO from "'+q.status+'" quote?'))return;}
  if (DB.purchases && DB.purchases.find(function(p){return String(p.qid)===String(qid);})) { toast(' Purchase list exists for '+q.qno); go('purchase'); return; }
  // Consolidate from ALL BOMs (multi-BOM support)
  const allItems = [];
  if (q.boms && q.boms.length) {
    q.boms.forEach(function(bom){ (bom.items||[]).forEach(function(it){ allItems.push(it); }); });
  } else {
    (q.items||[]).forEach(function(it){ allItems.push(it); });
  }
  const consolidated = {};
  allItems.forEach(it => {
    const key = it.pid + '~~' + it.bid;
    if (consolidated[key]) consolidated[key].qty += it.qty;
    else consolidated[key] = { ...it, id: uid() };
  });
  const items = Object.values(consolidated).map(it => ({
    ...it, id:uid(), pRate: effRate(it), rcvd: 0, note:''
  }));
  DB.purchases.unshift({ id:uid(), qid, qno:q.qno, customer:q.customer,
    title:q.title, date:today(), status:'pending', items });
  var _pc=document.getElementById('pcnt'); if(_pc) _pc.textContent = DB.purchases.length;
  log('Purchase list: ' + q.qno + ' — ' + q.customer);
  toast('✓ Purchase list created'); persistDB();
  go('purchase');
}

function rPurchase() {
  var _ps  = (typeof purSearch!=='undefined') ? purSearch : '';
  var _pf  = (typeof purFilter!=='undefined') ? purFilter : 'all';

  if (!DB.purchases.length) return '<div class="empty card p4">'+
    '<div class="empty-ico" style="font-size:40px;opacity:.3">📦</div>'+
    '<div class="empty-title">No purchase lists</div>'+
    '<div class="empty-sub">Go to Quotes and click the cart icon on any Won quote to auto-generate a purchase list.</div>'+
    '<button class="sm bT mt3" onclick="go(\'quotes\')">View Quotes</button></div>';

  var afs = [];
  if (_ps) afs.push({label:'Search: '+_ps, remove:"purSearch='';go('purchase')"});
  if (_pf!=='all') afs.push({label:'Status: '+_pf, remove:"purFilter='all';go('purchase')"});

  var searchBar = _osbHtml({
    id:'pur-osb', val:_ps, placeholder:'Search quote, customer, item…',
    onInput:"purSearch=this.value;go('purchase')",
    onClear:"purSearch='';go('purchase')",
    activeFilters:afs,
    filters:[
      {label:'Pending',  action:"purFilter='pending';go('purchase')",  active:_pf==='pending'},
      {label:'Partial',  action:"purFilter='partial';go('purchase')",  active:_pf==='partial'},
      {label:'Complete', action:"purFilter='complete';go('purchase')", active:_pf==='complete'},
    ],
    sortBys:[
      {label:'Newest First', action:"purSort='date';purSortDir=-1;go('purchase')", active:true, dir:'desc'},
      {label:'Customer A→Z', action:"purSort='customer';purSortDir=1;go('purchase')", active:false},
      {label:'Total ↓',      action:"purSort='total';purSortDir=-1;go('purchase')",   active:false},
    ]
  });

  var list = DB.purchases.filter(function(pur){
    var rcvd  = pur.items.filter(function(i){return +(i.rcvd||0)>=(+(i.qty)||1);}).length;
    var pct   = pur.items.length ? rcvd/pur.items.length : 0;
    var status = pct===1?'complete':pct===0?'pending':'partial';
    if (_pf!=='all' && status!==_pf) return false;
    if (_ps) {
      var hay = (pur.qno||'')+' '+(pur.customer||'')+' '+(pur.title||'');
      pur.items.forEach(function(i){hay+=' '+(i.n||'');});
      if (!hay.toLowerCase().includes(_ps.toLowerCase())) return false;
    }
    return true;
  });

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<span class="list-count">'+list.length+(list.length!==DB.purchases.length?' of '+DB.purchases.length:'')+' lists</span>'+
  '</div>';

  var cards = list.map(function(pur){
    var tc   = pur.items.reduce(function(s,i){return s+(+(i.qty)||0)*(+(i.pRate||i.rate)||0);},0);
    var rcvd = pur.items.filter(function(i){return +(i.rcvd||0)>=(+(i.qty)||1);}).length;
    var pct  = pur.items.length ? Math.round(rcvd/pur.items.length*100) : 0;
    var stCls = pct===100?'badge-ok':pct===0?'badge-neu':'badge-info';
    var stTxt = pct===100?'Complete':pct===0?'Pending':'In Progress ('+pct+'%)';
    return '<div class="card mb3">'+
      '<div class="pur-card-hdr">'+
        '<div style="flex:1;min-width:0">'+
          '<div class="flex ic g2 mb1">'+
            '<span class="mono fw8 tA" style="font-size:14px">'+esc(pur.qno)+'</span>'+
            '<span class="tag">'+pur.items.length+' items</span>'+
            '<span class="badge '+stCls+'">'+stTxt+'</span>'+
          '</div>'+
          '<div class="pur-card-meta">'+esc(pur.customer||'—')+' · '+esc(pur.title||'—')+' · '+esc(pur.date||'')+'</div>'+
          '<div class="pur-progress">'+
            '<div class="pur-prog-bar"><div class="pur-prog-fill" style="width:'+pct+'%;background:'+(pct===100?'var(--ok)':'var(--A)')+'"></div></div>'+
            '<span style="font-size:11px;font-weight:700;color:'+(pct===100?'var(--ok)':pct===0?'var(--o-text3)':'var(--A)')+'">'+rcvd+'/'+pur.items.length+' received</span>'+
            '<span class="mono fw7 tT" style="margin-left:auto">₹'+fmt(tc)+'</span>'+
          '</div>'+
        '</div>'+
        '<div class="act-btns" style="flex-shrink:0">'+
          '<button class="sm bT" onclick="printPO('+pur.id+')"><svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="16" height="10" rx="1"/><path d="M6 7V4h8v3M6 14h8"/></svg> Print PO</button>'+
          '<button class="xs bR" onclick="if(confirm(\'Remove this purchase list?\'))DB.purchases=DB.purchases.filter(function(pp){return pp.id!=='+pur.id+'});persistDB();go(\'purchase\')" title="Delete"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h12M8 7V4h4v3M9 10v6M11 10v6"/></svg></button>'+
        '</div>'+
      '</div>'+
      '<div class="tbl-scroll">'+
      '<table class="mod-table" style="font-size:12.5px">'+
        '<thead><tr><th>#</th><th>Item</th><th>Make / Brand</th><th>Spec</th><th class="td-c">Qty</th><th class="td-num">Rate</th><th class="td-num">Total</th><th class="td-c">Rcvd</th><th class="td-c">Update</th></tr></thead>'+
        '<tbody>'+pur.items.map(function(it,ii){
          var done = +(it.rcvd||0)>=(+(it.qty)||1);
          return '<tr style="'+(done?'opacity:.6':'')+'">'+
            '<td class="td-c tx-m tx-xs">'+(ii+1)+'</td>'+
            '<td><div class="fw6">'+esc(it.n||'—')+'</div></td>'+
            '<td class="tx-sm">'+esc(it.bid||it.make||'—')+'</td>'+
            '<td class="tx-xs tx-m">'+esc(it.tech||'—')+'</td>'+
            '<td class="td-c mono fw7">'+it.qty+'</td>'+
            '<td class="td-num tx-sm">₹'+fmt(it.pRate||it.rate||0)+'</td>'+
            '<td class="td-num fw7">₹'+fmt((+(it.qty)||0)*(+(it.pRate||it.rate)||0))+'</td>'+
            '<td class="td-c"><span class="badge '+(done?'badge-ok':'badge-neu')+'">'+esc(String(it.rcvd||0))+'/'+it.qty+'</span></td>'+
            '<td class="td-c">'+
              '<input type="number" min="0" max="'+it.qty+'" value="'+(it.rcvd||0)+'" style="width:52px;text-align:center;padding:3px 4px;border:1px solid var(--o-border);border-radius:3px;font-size:12px" '+
              'onchange="(function(){var pur=DB.purchases.find(function(p){return p.id==='+pur.id+'});if(pur)pur.items['+ii+'].rcvd=Math.min(Math.max(parseInt(this.value)||0,0),pur.items['+ii+'].qty);persistDB();go(\'purchase\')}).call(this)">'+
            '</td>'+
          '</tr>';
        }).join('')+
        '<tr style="background:var(--o-surface2)"><td colspan="6" style="text-align:right;padding:8px 12px;font-weight:700;font-size:12.5px;color:var(--o-text3)">Total</td>'+
          '<td class="td-num fw8 tA">₹'+fmt(tc)+'</td><td colspan="2"></td></tr>'+
        '</tbody>'+
      '</table></div>'+
    '</div>';
  }).join('');

  return '<div class="mod-wrap">'+toolbar+cards+'</div>';
}


function printPO(id) {
  const pur = DB.purchases.find(p=>p.id==id); if(!pur) return;
  const W = window.open('','_blank');
  if (!W || W.closed) { toast(' Popup blocked — allow popups in browser settings'); return; }
  const tot = pur.items.reduce((s,i)=>s+i.qty*i.pRate,0);
  W.document.write(`<!DOCTYPE html><html><head><title>PO-${pur.qno}</title>
  <style>body{font-family:'Segoe UI',Arial,sans-serif;font-size:11.5px;padding:22px;max-width:940px;margin:0 auto}
  table{width:100%;border-collapse:collapse;margin:10px 0}th{background:#f0ede6;padding:6px 8px;font-size:10.5px;border:1px solid #d8d3c8;font-weight:700}
  td{padding:5px 8px;border:1px solid #e8e4dc}@media print{button{display:none}}</style></head><body>
  <h2 style="color:#c8700a;margin:0 0 4px">'+(CO.name||'MY SOLAR')+' — PURCHASE ORDER</h2>
  <p style="color:#7a705e;font-size:11px;margin-bottom:12px">For Quote: ${pur.qno} · ${pur.title} · ${pur.customer||'—'} · ${pur.date}</p>
  <table><tr><th>#</th><th>Component</th><th>Spec</th><th>Brand</th><th>Qty</th><th>Rate ₹</th><th>Total ₹</th><th>Vendor</th><th>Note</th></tr>
  ${pur.items.map((it,i)=>{const p=gPr(it.pid),b=gB(it.bid);
    return`<tr><td>${i+1}</td><td style="font-weight:600">${p?esc(p.n):it.pid}</td><td style="font-size:10px">${p?esc(p.spec):''}</td><td>${b?esc(b.n):it.bid}</td><td style="text-align:center">${it.qty}</td><td style="text-align:right">₹${fmt(it.pRate)}</td><td style="text-align:right;font-weight:600">₹${fmt(it.qty*it.pRate)}</td><td>${it.vendor||'—'}</td><td>${it.poNote||''}</td></tr>`;
  }).join('')}
  <tr style="background:#fdf0e0;font-weight:700"><td colspan="6" style="text-align:right">TOTAL</td><td style="text-align:right">₹${fmt(tot)}</td><td colspan="2"></td></tr>
  </table>
  <button onclick="window.print()" style="margin-top:12px;padding:8px 18px;background:#c8700a;color:#fff;border:none;cursor:pointer;border-radius:5px"> Print</button>
  </body></html>`);

  W.document.close();}

/* ══════════════════════════════════════════════════════
   INVOICES
══════════════════════════════════════════════════════ */
function createInv(qid) {
  const q = DB.quotes.find(q=>q.id==qid); if(!q) return;
  // Prevent duplicate invoice for same quote
  var existing = DB.invoices.find(function(i){return i.qid==qid;});
  if (existing) {
    toast(' Invoice ' + existing.no + ' already exists for this quote');
    go('invoices');
    return;
  }
  var _yr = new Date().getFullYear().toString().slice(-2);
  var _maxSeq=DB.invoices.reduce(function(m,i){var n=+(i.no||'').replace(/[^0-9]/g,'');return n>m?n:m;},0);
  var _seq = String(_maxSeq+1).padStart(3,'0');
  var no = 'INV-'+_yr+'-'+_seq;
  DB.invoices.unshift({ id:uid(), no, qid, qno:q.qno, customer:q.customer, title:q.title,
    date:today(), amount:q.final, status:'unpaid', paidAmt:0, note:'' });
  q.status = 'invoiced';
  var _ic=document.getElementById('icnt');if(_ic)_ic.textContent=DB.invoices.length;
  log('Invoice: ' + no + ' — ' + q.customer + ' — ₹' + fmt(q.final));
  toast('✓ Invoice ' + no + ' created');
  persistDB();
  go('invoices');
}

function rInvoices() {
  var _invF    = (typeof invFilter!=='undefined') ? invFilter : 'all';
  var _invS    = (typeof invSearch!=='undefined') ? invSearch : '';
  var _invSort = (typeof invSort!=='undefined') ? invSort : 'date';
  var _invSortD = (typeof invSortDir!=='undefined') ? invSortDir : -1;

  var pending  = DB.invoices.filter(function(i){return i.status!=='paid';}).reduce(function(s,i){return s+(i.amount||0);},0);
  var paid     = DB.invoices.filter(function(i){return i.status==='paid';}).reduce(function(s,i){return s+(i.amount||0);},0);
  var overdue  = DB.invoices.filter(function(i){return i.status==='overdue';}).length;
  var partial  = DB.invoices.filter(function(i){return i.status==='partial';}).reduce(function(s,i){return s+(i.amount||0);},0);

  if (!DB.invoices.length) return '<div class="empty card p4">'+
    '<div class="empty-ico" style="font-size:40px;opacity:.3">🧾</div>'+
    '<div class="empty-title">No invoices yet</div>'+
    '<div class="empty-sub">Mark a quote as Won, then generate an invoice from Quotes.</div>'+
    '<button class="sm bT mt3" onclick="go(\'quotes\')">View Quotes</button></div>';

  /* KPIs */
  var kpiRow = '<div class="kpi-row-4">'+
    '<div class="kpi"><div class="kpi-l">Total Invoices</div><div class="kpi-v">'+DB.invoices.length+'</div><div class="kpi-s"><span class="stat-chip up">'+DB.invoices.filter(function(i){return i.status==='paid';}).length+' paid</span></div></div>'+
    '<div class="kpi"><div class="kpi-l">Pending</div><div class="kpi-v" style="color:var(--warn)">₹'+fmt(pending)+'</div><div class="kpi-s"><span class="stat-chip warn">awaiting</span></div></div>'+
    '<div class="kpi"><div class="kpi-l">Received</div><div class="kpi-v" style="color:var(--ok)">₹'+fmt(paid)+'</div><div class="kpi-s"><span class="stat-chip up">collected</span></div></div>'+
    '<div class="kpi '+(overdue?'':'')+'"><div class="kpi-l">Overdue</div><div class="kpi-v '+(overdue?'tR':'')+'">'+overdue+'</div></div>'+
  '</div>';

  /* Active filter pills */
  var afs = [];
  if (_invF!=='all') afs.push({label:'Status: '+_invF, remove:"invFilter='all';go('invoices')"});
  if (_invS)         afs.push({label:'Search: '+_invS, remove:"invSearch='';go('invoices')"});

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
    ],
    groupBys:[],
    sortBys:[
      {label:'Date (Newest)', action:"invSort='date';invSortDir=-1;go('invoices')",   active:_invSort==='date'&&_invSortD===-1, dir:'desc'},
      {label:'Date (Oldest)', action:"invSort='date';invSortDir=1;go('invoices')",    active:_invSort==='date'&&_invSortD===1,  dir:'asc'},
      {label:'Amount ↓',      action:"invSort='amount';invSortDir=-1;go('invoices')", active:_invSort==='amount', dir:'desc'},
      {label:'Customer A→Z',  action:"invSort='customer';invSortDir=1;go('invoices')",active:_invSort==='customer'},
    ]
  });

  /* Status quick tabs */
  var tabs = '<div class="inv-tabs mb2">'+
    ['all','unpaid','partial','paid','overdue'].map(function(s){
      var cnt = s==='all' ? DB.invoices.length : DB.invoices.filter(function(i){return i.status===s;}).length;
      return '<button class="inv-tab'+(_invF===s?' on':'')+'" onclick="invFilter=\''+s+'\';go(\'invoices\')">'+
        s.charAt(0).toUpperCase()+s.slice(1)+' ('+cnt+')</button>';
    }).join('')+'</div>';

  /* Filter + sort list */
  var invList = DB.invoices.filter(function(i){
    if (_invF!=='all' && i.status!==_invF) return false;
    if (_invS && ![(i.invno||''),(i.customer||''),(i.qno||''),(i.title||'')].join(' ').toLowerCase().includes(_invS.toLowerCase())) return false;
    return true;
  }).sort(function(a,b){
    var av=a[_invSort]||'', bv=b[_invSort]||'';
    return _invSortD*(av<bv?-1:av>bv?1:0);
  });

  var ST_MAP = {paid:'badge-ok',unpaid:'badge-warn',partial:'badge-info',overdue:'badge-err'};
  var tableRows = invList.length ? invList.map(function(inv){
    var stCls = ST_MAP[inv.status]||'badge-neu';
    return '<tr onclick="openInvoice(\''+inv.id+'\')" style="cursor:pointer">'+
      '<td><span class="mono fw7 tx-A">'+esc(inv.invno||inv.id)+'</span></td>'+
      '<td><div class="fw6">'+esc(inv.customer||'—')+'</div><div class="tx-xs tx-m">'+esc(inv.qno||'')+'</div></td>'+
      '<td class="tx-sm">'+esc(inv.title||'—')+'</td>'+
      '<td class="td-num fw7">₹'+fmt(inv.amount||0)+'</td>'+
      '<td class="td-c"><span class="badge '+stCls+'">'+esc(inv.status||'unpaid')+'</span></td>'+
      '<td class="tx-sm tx-m">'+esc(inv.date||'—')+'</td>'+
      '<td class="td-c">'+
        (inv.status!=='paid'?'<button class="xs bG" onclick="event.stopPropagation();markInvoicePaid(\''+inv.id+'\')">Mark Paid</button>':
         '<span class="tx-xs tx-m">Paid</span>')+
        ' <button class="xs" onclick="event.stopPropagation();printInvoice(\''+inv.id+'\')" title="Print">🖨</button>'+
      '</td>'+
    '</tr>';
  }).join('') :
  '<tr><td colspan="7" class="empty" style="padding:28px">'+
    '<div class="empty-ico">🧾</div><div class="empty-title">No matching invoices</div>'+
    (afs.length?'<button class="sm bG mt2" onclick="invFilter=\'all\';invSearch=\'\';go(\'invoices\')">Clear filters</button>':'')+
  '</td></tr>';

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<span class="list-count">'+invList.length+(invList.length!==DB.invoices.length?' of '+DB.invoices.length:'')+' invoices</span>'+
    '<button class="sm" onclick="exportInvoicesCSV()" title="Export"><svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14l6 4 6-4M4 10l6 4 6-4M10 2v8"/></svg></button>'+
  '</div>';

  return '<div class="mod-wrap">'+kpiRow+tabs+toolbar+
    '<div class="card" style="overflow:hidden"><div class="tbl-scroll">'+
      '<table class="mod-table">'+
        '<thead><tr>'+
          '<th>Invoice #</th><th>Customer / Quote</th><th>Title</th>'+
          '<th class="td-num">Amount</th><th class="td-c">Status</th>'+
          '<th>Date</th><th class="td-c">Actions</th>'+
        '</tr></thead>'+
        '<tbody>'+tableRows+'</tbody>'+
      '</table></div></div></div>';
}


function printInv(id) {
  var inv = DB.invoices.find(function(i){return i.id==id;}); if(!inv) return;
  var q   = DB.quotes.find(function(x){return x.id===inv.qid;});

  var W = window.open('','_blank');
  if (!W || W.closed) { toast('\u26a0 Popup blocked \u2014 allow popups and retry'); return; }

  /* ── Build item rows from linked quote ── */
  var itemRows = '';
  if (q) {
    var allItems = [];
    if (q.boms && q.boms.length) {
      q.boms.forEach(function(bom){ (bom.items||[]).forEach(function(it){ allItems.push(it); }); });
    } else {
      (q.items||[]).forEach(function(it){ allItems.push(it); });
    }
    allItems.forEach(function(it, i) {
      var p = gPr(it.pid), b = gB(it.bid), rate = effRate(it);
      itemRows +=
        '<tr>' +
          '<td style="text-align:center;color:#888">' + (i+1) + '</td>' +
          '<td><b>' + esc(p ? p.n : it.pid) + '</b>' +
            (p && p.spec ? '<br><span style="font-size:10px;color:#9a8a78">' + esc(p.spec) + '</span>' : '') +
          '</td>' +
          '<td style="color:#5a4a30">' + esc(b ? b.n : (it.bid||'')) + '</td>' +
          '<td style="text-align:center;font-weight:600">' + it.qty + '</td>' +
          '<td style="text-align:right;font-family:monospace">\u20b9' + fmt(rate) + '</td>' +
          '<td style="text-align:right;font-family:monospace;font-weight:700">\u20b9' + fmt(rate * it.qty) + '</td>' +
        '</tr>';
    });
  }

  var css =
    '*{box-sizing:border-box;margin:0;padding:0}' +
    'body{font-family:"Segoe UI",Arial,sans-serif;font-size:12px;color:#1c1810;background:#fff;padding:28px 34px;max-width:860px;margin:0 auto}' +
    '.hdr{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:14px;border-bottom:3px solid #c8700a;margin-bottom:18px}' +
    '.co-name{font-size:22px;font-weight:900;color:#c8700a;line-height:1}' +
    '.co-info{font-size:11px;color:#9a8a78;margin-top:4px;line-height:1.6}' +
    '.inv-block{text-align:right}' +
    '.inv-ttl{font-size:20px;font-weight:800;letter-spacing:.08em;color:#2d2a24}' +
    '.inv-no{font-size:15px;font-weight:700;color:#c8700a;margin-top:4px}' +
    '.inv-meta{font-size:11px;color:#9a8a78;margin-top:3px}' +
    '.meta{display:grid;grid-template-columns:1fr 1fr;border:1.5px solid #d8d0c4;border-radius:7px;overflow:hidden;margin-bottom:20px}' +
    '.mc{padding:9px 14px}.mc-lbl{font-size:9.5px;font-weight:800;color:#9a8a78;text-transform:uppercase;letter-spacing:.07em;margin-bottom:3px}' +
    '.mc-val{font-size:13px;font-weight:600}' +
    '.mc:nth-child(2),.mc:nth-child(4){border-left:1.5px solid #d8d0c4}' +
    '.mc:nth-child(3),.mc:nth-child(4){border-top:1.5px solid #d8d0c4}' +
    '.sec-hdr{font-size:11px;font-weight:800;color:#7a4a20;text-transform:uppercase;letter-spacing:.08em;padding:8px 14px;background:#f5ede0;border-radius:7px 7px 0 0;border:1.5px solid #e8d0b0;border-bottom:none;margin-top:22px}' +
    '.sec-body{border:1.5px solid #e8d0b0;border-radius:0 0 7px 7px;overflow:hidden}' +
    'table{width:100%;border-collapse:collapse}' +
    'thead th{padding:8px 12px;background:#f0ede6;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#8a7060;border-bottom:2px solid #d8d0c4;text-align:left}' +
    'thead th.r{text-align:right}thead th.c{text-align:center}' +
    'tbody td{padding:7px 12px;border-bottom:1px solid #ede8e0}' +
    'tbody tr:nth-child(even){background:#fdfaf6}' +
    '.tot{background:#c8700a!important}' +
    '.tot td{padding:12px 14px;color:#fff;font-weight:800;font-size:14px}' +
    '.terms{margin-top:20px;padding:12px 16px;background:#faf7f2;border:1.5px solid #d8d0c4;border-radius:7px;font-size:12px;line-height:1.9;color:#3e3a30}' +
    '.terms b{color:#1c1810;min-width:120px;display:inline-block}' +
    '.foot{margin-top:18px;padding-top:14px;border-top:1.5px solid #d8d0c4;font-size:11px;color:#9a8a78;display:flex;justify-content:space-between;align-items:flex-end}' +
    '.sig{border:1.5px dashed #c8c0b0;border-radius:7px;padding:20px 26px;text-align:center;min-width:170px}' +
    '.sig-ln{border-top:1px solid #d8c8b0;margin-top:34px;padding-top:6px;font-size:11px}' +
    '.pbt{text-align:center;margin-top:20px}' +
    '@page{size:A4;margin:10mm}@media print{.pbt{display:none}body{padding:16px 20px}}';

  var logoHtml = CO.logoData
    ? '<img src="' + CO.logoData + '" style="max-height:60px;max-width:140px;object-fit:contain" alt="' + esc(CO.name||'Logo') + '">'
    : '';

  var ST = '<' + 'style>', SE = '<' + '/style>';
  W.document.write(
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
    '<title>Invoice ' + esc(inv.no) + '</title>' +
    ST + css + SE +
    '</head><body>' +

    '<div class="hdr">' +
      '<div style="display:flex;align-items:center;gap:14px">' +
        (logoHtml ? '<div style="flex-shrink:0">' + logoHtml + '</div>' : '') +
        '<div>' +
          '<div class="co-name">\u2600\uFE0F ' + esc(CO.name||'MY SOLAR') + '</div>' +
          '<div class="co-info">' +
            esc(CO.tagline||'Solar Products & Solutions') + '<br>' +
            esc(CO.address||'Gujarat') +
            (CO.phone ? ' \u00b7 ' + esc(CO.phone) : '') +
            (CO.gstin ? '<br>GSTIN: ' + esc(CO.gstin) : '') +
            (CO.upi   ? '<br>UPI: '   + esc(CO.upi)   : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="inv-block">' +
        '<div class="inv-ttl">INVOICE</div>' +
        '<div class="inv-no">' + esc(inv.no) + '</div>' +
        '<div class="inv-meta">Date: ' + inv.date + '</div>' +
        '<div class="inv-meta">Against: ' + esc(inv.qno) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="meta">' +
      '<div class="mc"><div class="mc-lbl">Customer / Firm</div><div class="mc-val">' + esc(inv.customer||'\u2014') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Product / Project</div><div class="mc-val">' + esc(inv.title||'\u2014') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Invoice No.</div><div class="mc-val">' + esc(inv.no) + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Status</div><div class="mc-val">' + esc(inv.status||'unpaid') + '</div></div>' +
    '</div>' +

    (itemRows
      ? '<div class="sec-hdr">Component Breakdown</div>' +
        '<div class="sec-body"><table><thead><tr>' +
          '<th class="c" style="width:32px">#</th>' +
          '<th>Component / Specification</th>' +
          '<th style="width:90px">Brand</th>' +
          '<th class="c" style="width:44px">Qty</th>' +
          '<th class="r" style="width:90px">Rate \u20b9</th>' +
          '<th class="r" style="width:100px">Total \u20b9</th>' +
        '</tr></thead><tbody>' + itemRows + '</tbody></table></div>'
      : '') +

    '<div class="sec-hdr" style="margin-top:' + (itemRows?'16':'0') + 'px">Invoice Summary</div>' +
    '<div class="sec-body"><table>' +
      '<tbody>' +
        '<tr class="tot">' +
          '<td>INVOICE TOTAL</td>' +
          '<td style="text-align:right;font-family:monospace;font-size:20px">\u20b9' + fmt(inv.amount) + '</td>' +
        '</tr>' +
      '</tbody>' +
    '</table></div>' +

    (q
      ? '<div class="terms">' +
          '<b>Payment Terms:</b> ' + esc(q.terms||'As agreed') + '<br>' +
          '<b>Delivery:</b> '      + esc(q.delivery||'As agreed') + '<br>' +
          '<b>Validity:</b> '      + esc(q.validity||'') + '<br>' +
          '<b>Note:</b> '          + esc(CO.noteDefault||'Thank you for your business.') +
        '</div>'
      : '') +

    '<div class="foot">' +
      '<div>' +
        '<div style="font-weight:700;font-size:12.5px;color:#3e3a30;margin-bottom:3px">' + esc(CO.name||'MY SOLAR') + '</div>' +
        esc(CO.address||'') + '<br>' +
        (CO.phone ? esc(CO.phone) + '<br>' : '') +
        (CO.gstin ? 'GSTIN: ' + esc(CO.gstin) + '<br>' : '') +
        (CO.bank  ? esc(CO.bank) + (CO.ifsc ? ' &nbsp;|&nbsp; IFSC: ' + esc(CO.ifsc) : '') : '') +
      '</div>' +
      '<div class="sig">Authorised Signatory<div class="sig-ln">' + esc(CO.name||'MY SOLAR') + '</div></div>' +
    '</div>' +

    '<div class="pbt">' +
      '<button onclick="window.print()" style="padding:11px 30px;background:#c8700a;color:#fff;border:none;cursor:pointer;border-radius:7px;font-size:14px;font-weight:700;font-family:inherit">\uD83D\uDDA8 Print / Save as PDF</button>' +
      '&nbsp;&nbsp;' +
      '<button onclick="window.close()" style="padding:11px 18px;background:#f5ede0;color:#7a4a20;border:1.5px solid #e8d0b0;cursor:pointer;border-radius:7px;font-size:14px;font-family:inherit">Close</button>' +
    '</div>' +
    '</body></html>'
  );
  W.document.close();
}


/* ══════════════════════════════════════════════════════
   PRICE MATRIX
══════════════════════════════════════════════════════ */
function setPrice(bid, pid, val) {
  if (!bid || !pid) return;
  var key = bid + '_' + pid;
  var n = parseFloat(val);
  if (val === '' || val === null || isNaN(n) || n < 0) {
    delete DB.prices[key];
  } else {
    DB.prices[key] = n;
  }
  persistDB();
  try { gPmRender(); } catch(e) { var tb=document.getElementById('pm-tbody'); if(!tb) go('price'); }
}

function rPrice() {
  const ab    = aB();
  const cats = DB.products.reduce(function(acc,p){if(acc.indexOf(p.cat)<0)acc.push(p.cat);return acc;},[]);
  const total = Object.keys(DB.prices).length;
  const poss  = DB.products.length * ab.length;
  return `
  <div class="flex ic g2 mb3" style="flex-wrap:wrap">
    <input id="pm-f" placeholder=" Filter products…" value="${esc(pmFilter)}" oninput="pmFilterInput(this.value)" style="width:220px">
    <select id="pm-b" style="max-width:160px" onchange="pmBrand=this.value;setTimeout(function(){var tb=document.getElementById('pm-tbody');if(tb){pmBrand=document.getElementById('pm-b')?document.getElementById('pm-b').value:'';gPmRender();}else{go('price');}},50)">
      <option value="">All Brands</option>
      ${ab.map(b=>`<option value="${b.id}"${pmBrand===b.id?' selected':''}>${esc(b.n)}</option>`).join('')}
    </select>
    <span class="tag tA">${total} prices</span>
    <span class="tx-sm tx-m">${(poss?total/poss*100:0).toFixed(0)}% coverage</span>
  </div>
  ${cats.map(cat=>{
    let prods = DB.products.filter(p=>p.cat===cat);
    if(pmFilter) prods = prods.filter(p=>p.n.toLowerCase().includes(pmFilter.toLowerCase())||p.spec.toLowerCase().includes(pmFilter.toLowerCase()));
    if(!prods.length) return '';
    let showB = pmBrand ? ab.filter(b=>b.id===pmBrand) : ab.filter(b=>prods.some(p=>DB.prices[b.id+'_'+p.id]!==undefined));
    if(!showB.length) showB = ab.slice(0,8);
    return `<div class="mb4">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span style="font-size:12.5px;font-weight:700;color:var(--o-text2);text-transform:uppercase;letter-spacing:.05em">${cat}</span><span class="tx-xs tx-m">${prods.length} products × ${showB.length} brands shown</span></div>
      <div class="pm" style="overflow-x:auto;-webkit-overflow-scrolling:touch">
      <table>
        <thead><tr>
          <th style="min-width:175px">Product / Spec</th>
          ${showB.map(b=>`<th class="pm-hd">${esc(b.n)}</th>`).join('')}
        </tr></thead>
        <tbody>
        ${prods.map(prod=>`<tr>
          <td>
            <div class="fw6 tx-sm">${esc(prod.n)}</div>
            <div class="tx-xs tx-m">${esc(prod.spec)}</div>
          </td>
          ${showB.map(b=>{
            const k=b.id+'_'+prod.id, v=DB.prices[k];
            return`<td class="pm-cell${v!==undefined?' has':' miss'}">
              <input type="number" min="0" value="${v||''}" placeholder="—"
                title="${esc(b.n)} × ${esc(prod.n)}"
                onfocus="this.select()"
                onchange="pmSet('${k}',+this.value,this)">
            </td>`;
          }).join('')}
        </tr>`).join('')}
        </tbody>
      </table>
      </div>
    </div>`;
  }).join('')}`;
}

function pmSet(k, v, el) {
  if (v>0) { DB.prices[k]=v; el.closest('td').className='pm-cell has'; }
  else { delete DB.prices[k]; el.closest('td').className='pm-cell miss'; }
  persistDB();
}

function addPriceMo() {
  const ab = aB();
  openMo('Add / Update Price',`
    <div style="display:flex;flex-direction:column;gap:10px">
      <div><span class="lbl">Product</span>
        <select id="ap-p">${[...new Set(DB.products.map(p=>p.cat))].map(c=>`<optgroup label="${c}">${DB.products.filter(p=>p.cat===c).map(p=>`<option value="${p.id}">${esc(p.n)}</option>`).join('')}</optgroup>`).join('')}</select>
      </div>
      <div><span class="lbl">Brand</span><select id="ap-b">${ab.map(b=>`<option value="${b.id}">${esc(b.n)}</option>`).join('')}</select></div>
      <div><span class="lbl">Unit Price ₹</span><input type="number" id="ap-v" placeholder="0" min="0"></div>
    </div>`,
  ()=>{
    const v = +document.getElementById('ap-v').value;
    if(!v){ toast(' Enter a valid price'); return; }
    DB.prices[document.getElementById('ap-b').value+'_'+document.getElementById('ap-p').value] = v;
    closeMo(); go('price'); toast('✓ Price saved');
  });
}

function exportCSV() {
  // Legacy dead code — redirect to exportPriceCSV
  return exportPriceCSV();
}
function _exportCSV_original() {
  const rows = ['Product,Specification,Brand,Price (₹)'];
  Object.entries(DB.prices).forEach(([k,v])=>{
    const us = k.indexOf('_');
    if(us<0) return;
    const bid=k.slice(0,us), pid=k.slice(us+1);
    const b=gB(bid), p=gPr(pid);
    if(b&&p) rows.push(`"${p.n}","${p.spec}","${b.n}",${v}`);
  });
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));
  a.download='MySolar_Prices.csv'; a.click();
  toast('✓ CSV exported');
}

/* ══════════════════════════════════════════════════════
   MASTERS
══════════════════════════════════════════════════════ */
function rMasters() {
  const tabs=[['brands','Brands'],['cats','Categories'],['products','Products'],['boms','BOM Templates']];
  return `
  <div class="mtabs">${tabs.map(([k,l])=>`<button class="mtab${mTab===k?' on':''}" onclick="mTab='${k}';go('masters')">${l}</button>`).join('')}</div>
  ${mTab==='brands'?rMBrands():mTab==='cats'?rMCats():mTab==='products'?rMProds():rMBomsNew()}`;
}

function refreshMAdd() {
  var btn = document.getElementById('m-addbtn'); if(!btn) return;
  var lbl = {brands:'+ Add Brand', cats:'+ Add Category', products:'+ Add Product', boms:'+ Build Template'}[mTab] || '+ Add';
  var fn  = {brands:'addBrand()', cats:'addCat()', products:'addProduct()', boms:'openBomBuilder(null)'}[mTab] || '';
  btn.textContent = lbl;
  if (fn) btn.setAttribute('onclick', fn);
  btn.style.display = fn ? '' : 'none';
}

// BRANDS
function rMBrands() {
  var _bs = (typeof brandSearch!=='undefined') ? brandSearch : '';
  var _bc = (typeof brandCatFilter!=='undefined') ? brandCatFilter : '';
  var cats = ['Primary','Import','Indian','Own','Generic','Other'];

  var list = DB.brands.filter(function(b){
    if (_bs && !b.n.toLowerCase().includes(_bs.toLowerCase()) && !(b.note||'').toLowerCase().includes(_bs.toLowerCase())) return false;
    if (_bc && b.cat!==_bc) return false;
    return true;
  });

  var afs = [];
  if (_bs) afs.push({label:'Search: '+_bs, remove:"brandSearch='';go('masters')"});
  if (_bc) afs.push({label:'Cat: '+_bc,    remove:"brandCatFilter='';go('masters')"});

  var searchBar = _osbHtml({
    id:'br-osb', val:_bs, placeholder:'Search brand name or note…',
    onInput:"brandSearch=this.value;go('masters')",
    onClear:"brandSearch='';go('masters')",
    activeFilters:afs,
    filters:cats.map(function(c){
      return {label:c, action:"brandCatFilter='"+(c==='Primary'&&_bc==='Primary'?'':c)+"';go('masters')", active:_bc===c};
    }),
    sortBys:[
      {label:'Name A→Z',     action:"brandSort='n';brandSortDir=1;go('masters')",  active:true},
      {label:'Category',     action:"brandSort='cat';brandSortDir=1;go('masters')", active:false},
      {label:'Price Count ↓',action:"brandSort='pc';brandSortDir=-1;go('masters')", active:false},
    ]
  });

  var rows = list.length ? list.map(function(b,bi){
    var pc = Object.keys(DB.prices).filter(function(k){return k.startsWith(b.id+'_');}).length;
    return '<tr class="'+(b.on?'':'ie-row')+'" style="'+(b.on?'':'opacity:.5')+'">'+
      '<td><input class="fw7" value="'+esc(b.n)+'" placeholder="Brand name" onchange="DB.brands.find(function(x){return x.id===\''+b.id+'\'}).n=this.value;persistDB()" style="font-weight:700"></td>'+
      '<td><select onchange="DB.brands.find(function(x){return x.id===\''+b.id+'\'}).cat=this.value;persistDB()">'+
        cats.map(function(c){return '<option value="'+c+'"'+(b.cat===c?' selected':'')+'>'+c+'</option>';}).join('')+
      '</select></td>'+
      '<td><input value="'+esc(b.note||'')+'" placeholder="e.g. Italian brand, SPD specialist…" onchange="DB.brands.find(function(x){return x.id===\''+b.id+'\'}).note=this.value;persistDB()"></td>'+
      '<td class="td-c"><input type="checkbox" '+(b.on?'checked':'')+' onchange="DB.brands.find(function(x){return x.id===\''+b.id+'\'}).on=this.checked?1:0;persistDB();go(\'masters\')"></td>'+
      '<td class="td-c"><span class="badge '+(pc>0?'badge-ok':'badge-neu')+'">'+pc+'</span></td>'+
      '<td class="td-actions"><button class="xs bR" onclick="delBrand(\''+b.id+'\')"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h12M8 7V4h4v3M9 10v6M11 10v6"/></svg></button></td>'+
    '</tr>';
  }).join('') :
  '<tr><td colspan="6" class="empty" style="padding:28px">'+
    '<div class="empty-ico">🏷️</div><div class="empty-title">No matching brands</div>'+
    (afs.length?'<button class="sm bG mt2" onclick="brandSearch=\'\';brandCatFilter=\'\';go(\'masters\')">Clear filters</button>':'')+
  '</td></tr>';

  return '<div class="card" style="overflow:hidden">'+
    '<div class="card-hdr">'+
      '<div class="flex ic g2">'+
        '<span class="fw7">Brands</span>'+
        '<span class="badge badge-neu">'+DB.brands.length+' total</span>'+
        '<span class="badge badge-ok">'+DB.brands.filter(function(b){return b.on;}).length+' active</span>'+
      '</div>'+
      '<button class="sm bA" onclick="addBrand()">+ Add Brand</button>'+
    '</div>'+
    '<div style="padding:10px 14px;border-bottom:1px solid var(--o-border2)">'+
      '<div class="list-toolbar">'+searchBar+'</div>'+
    '</div>'+
    '<div class="tbl-scroll">'+
      '<table class="iet">'+
        '<thead><tr>'+
          '<th style="min-width:130px">Brand Name</th>'+
          '<th style="width:110px">Category</th>'+
          '<th style="min-width:160px">Note / Description</th>'+
          '<th style="width:60px" class="td-c">Active</th>'+
          '<th style="width:70px" class="td-c">Prices</th>'+
          '<th style="width:42px"></th>'+
        '</tr></thead>'+
        '<tbody>'+rows+'</tbody>'+
      '</table>'+
    '</div>'+
    '<div class="notice mt2 mb2" style="margin:8px 14px;font-size:12px">'+
      '<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 7h.01"/></svg>'+
      'Edit inline. Uncheck Active to hide from dropdowns. Prices = count of brand-product price entries.'+
    '</div>'+
  '</div>';
}

function addBrand() {
  openMo('+ Add Brand',
    '<div style="display:flex;flex-direction:column;gap:10px">'+
    '<div><span class="lbl">Brand Name *</span><input id="nb-name" placeholder="e.g. Schneider"></div>'+
    '<div><span class="lbl">Category</span><select id="nb-cat">'+
    ['Primary','Import','Indian','Own','Generic','Other'].map(function(c){return '<option>'+c+'</option>';}).join('')+
    '</select></div>'+
    '<div><span class="lbl">Note (optional)</span><input id="nb-note" placeholder="Country, specialty"></div>'+
    '</div>',
    function(){
      var n=document.getElementById('nb-name').value.trim();
      if(!n){toast(' Brand name required');return;}
      DB.brands.push({id:'brand_'+uid(),n:n,cat:document.getElementById('nb-cat').value,on:1,note:document.getElementById('nb-note').value.trim()});
      persistDB();closeMo();go('masters');
      toast('✓ Brand '+n+' added');
    }
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='420px';var ni=document.getElementById('nb-name');if(ni)ni.focus();},30);
}
function delBrand(id) {
  if(!confirm('Delete brand and all its prices?')) return;
  DB.brands = DB.brands.filter(b=>b.id!==id);
  Object.keys(DB.prices).filter(k=>k.startsWith(id+'_')).forEach(k=>delete DB.prices[k]);
  persistDB(); go('masters');
}

// PRODUCTS
function rMProds() {
  var _ps  = (typeof prodSearch!=='undefined') ? prodSearch : '';
  var _pc  = (typeof prodCatFilter!=='undefined') ? prodCatFilter : '';
  var allCats = (DB.product_cats&&DB.product_cats.length) ? DB.product_cats :
    DB.products.reduce(function(a,p){if(a.indexOf(p.cat)<0)a.push(p.cat);return a;},[]);

  var list = DB.products.filter(function(p){
    if (_ps && !(p.n+' '+(p.spec||'')+' '+(p.cat||'')).toLowerCase().includes(_ps.toLowerCase())) return false;
    if (_pc && p.cat!==_pc) return false;
    return true;
  });

  var afs = [];
  if (_ps) afs.push({label:'Search: '+_ps, remove:"prodSearch='';go('masters')"});
  if (_pc) afs.push({label:'Cat: '+_pc,    remove:"prodCatFilter='';go('masters')"});

  var searchBar = _osbHtml({
    id:'pr-osb', val:_ps, placeholder:'Search product name or spec…',
    onInput:"prodSearch=this.value;go('masters')",
    onClear:"prodSearch='';go('masters')",
    activeFilters:afs,
    filters:allCats.map(function(c){
      return {label:c, action:"prodCatFilter='"+(c===_pc?'':c)+"';go('masters')", active:_pc===c};
    }),
    sortBys:[
      {label:'Name A→Z',   action:"prodSort='n';prodSortDir=1;go('masters')",  active:true},
      {label:'Category',   action:"prodSort='cat';prodSortDir=1;go('masters')", active:false},
      {label:'Brand Count ↓', action:"prodSort='bc';prodSortDir=-1;go('masters')", active:false},
    ]
  });

  var units = ['Nos','Mtr','Lot','Set','Pkg','Kg','Sqm','L'];
  var rows = list.length ? list.map(function(p,pi){
    var bc = DB.brands.filter(function(b){return DB.prices[b.id+'_'+p.id]!==undefined;}).length;
    var realIdx = DB.products.indexOf(p);
    return '<tr>'+
      '<td><input class="fw6" value="'+esc(p.n)+'" placeholder="Product name" onchange="DB.products['+realIdx+'].n=this.value;persistDB()"></td>'+
      '<td><select onchange="DB.products['+realIdx+'].cat=this.value;persistDB()">'+
        allCats.map(function(c){return '<option value="'+c+'"'+(p.cat===c?' selected':'')+'>'+c+'</option>';}).join('')+
        '<option value="Other"'+(allCats.indexOf(p.cat)<0?' selected':'')+'>Other</option>'+
      '</select></td>'+
      '<td><input value="'+esc(p.spec||'')+'" placeholder="e.g. 600V Type-2 40kA" onchange="DB.products['+realIdx+'].spec=this.value;persistDB()" style="font-size:12px"></td>'+
      '<td><select onchange="DB.products['+realIdx+'].unit=this.value;persistDB()">'+
        units.map(function(u){return '<option'+(p.unit===u?' selected':'')+'>'+u+'</option>';}).join('')+
      '</select></td>'+
      '<td class="td-c"><span class="badge '+(bc>0?'badge-ok':'badge-neu')+'">'+bc+'</span></td>'+
      '<td class="td-actions"><button class="xs bR" onclick="delProd(\''+p.id+'\')"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h12M8 7V4h4v3M9 10v6M11 10v6"/></svg></button></td>'+
    '</tr>';
  }).join('') :
  '<tr><td colspan="6" class="empty" style="padding:28px">'+
    '<div class="empty-ico">📦</div><div class="empty-title">No matching products</div>'+
    (afs.length?'<button class="sm bG mt2" onclick="prodSearch=\'\';prodCatFilter=\'\';go(\'masters\')">Clear filters</button>':'')+
  '</td></tr>';

  return '<div class="card" style="overflow:hidden">'+
    '<div class="card-hdr">'+
      '<div class="flex ic g2"><span class="fw7">Products</span><span class="badge badge-neu">'+DB.products.length+' items</span></div>'+
      '<button class="sm bA" onclick="addProduct()">+ Add Product</button>'+
    '</div>'+
    '<div style="padding:10px 14px;border-bottom:1px solid var(--o-border2)">'+
      '<div class="list-toolbar">'+searchBar+'</div>'+
    '</div>'+
    '<div class="tbl-scroll">'+
      '<table class="iet">'+
        '<thead><tr>'+
          '<th style="min-width:155px">Product Name</th>'+
          '<th style="width:120px">Category</th>'+
          '<th style="min-width:180px">Default Spec</th>'+
          '<th style="width:65px">Unit</th>'+
          '<th style="width:70px" class="td-c">Brands</th>'+
          '<th style="width:42px"></th>'+
        '</tr></thead>'+
        '<tbody>'+rows+'</tbody>'+
      '</table>'+
    '</div>'+
    '<div class="notice mt2 mb2" style="margin:8px 14px;font-size:12px">'+
      '<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 7h.01"/></svg>'+
      'Edit inline. Brands = count of brands with price entries for this product.'+
    '</div>'+
  '</div>';
}

function addProduct() {
  var cats=(DB.product_cats&&DB.product_cats.length)?DB.product_cats:
    DB.products.reduce(function(a,p){if(a.indexOf(p.cat)<0)a.push(p.cat);return a;},[]);
  openMo('+ Add Product',
    '<div style="display:flex;flex-direction:column;gap:10px">'+
    '<div><span class="lbl">Product Name *</span><input id="np-name" placeholder="e.g. DC MCB 16A 1000V"></div>'+
    '<div class="gr2 g2"><div><span class="lbl">Category</span><select id="np-cat">'+cats.map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+'</select></div>'+
    '<div><span class="lbl">Unit</span><select id="np-unit"><option>Nos</option><option>Mtr</option><option>Lot</option><option>Set</option></select></div></div>'+
    '<div><span class="lbl">Specification</span><input id="np-spec" placeholder="e.g. 16A 1000Vdc 4P 10kA"></div>'+
    '</div>',
    function(){
      var n=document.getElementById('np-name').value.trim();
      if(!n){toast(' Product name required');return;}
      DB.products.push({id:'p_'+uid(),n:n,cat:document.getElementById('np-cat').value,
        spec:document.getElementById('np-spec').value.trim()||'',
        unit:document.getElementById('np-unit').value});
      persistDB();closeMo();go('masters');
      toast('✓ Product '+n+' added');
    }
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='480px';var ni=document.getElementById('np-name');if(ni)ni.focus();},30);
}
function delProd(id) {
  if(!confirm('Delete product and all its prices?')) return;
  DB.products = DB.products.filter(p=>p.id!==id);
  Object.keys(DB.prices).filter(k=>k.endsWith('_'+id)).forEach(k=>delete DB.prices[k]);
  persistDB();
  go('masters');
}

// BOM TEMPLATES
function rMBoms() {
  return `
  <div class="card" style="overflow:hidden">
  <table>
    <thead><tr>
      <th style="min-width:180px">Template Name</th>
      <th style="width:90px">Category</th>
      <th style="min-width:180px">Specs</th>
      <th style="width:55px;text-align:center">Items</th>
      <th style="width:90px;text-align:right">Est. Cost</th>
      <th style="width:150px">Actions</th>
    </tr></thead>
    <tbody class="hov">
    ${DB.boms.map(t=>{
      const cost=t.items.reduce((s,i)=>s+i.qty*(gP(i.bid,i.pid)||0),0);
      return`<tr>
        <td class="fw7 tx-sm">${esc(t.n)}</td>
        <td>${catTag(t.cat)}</td>
        <td class="tx-xs tx-m">${esc(t.specs)}</td>
        <td style="text-align:center;font-weight:700">${t.items.length}</td>
        <td class="mono tx-r">₹${fmt(cost)}</td>
        <td><div class="flex g1">
          <button class="xs bT" onclick="loadAndBuild('${t.id}')">Load</button>
          <button class="xs" onclick="editBomTmpl('${t.id}')">Edit</button>
          <button class="xs" onclick="cloneBom('${t.id}')">Clone</button>
          <button class="xs bR" onclick="delBomTmpl('${t.id}')"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg></button>
        </div></td>
      </tr>`;
    }).join('')}
    </tbody>
  </table>
  <button class="iet-add" onclick="addBomTmpl()">+ Create New BOM Template</button>
  </div>`;
}

function loadAndBuild(id) { newQuote(); if(!BLD.boms)BLD.boms=[]; if(!BLD.boms.length)BLD.boms=[newBomEntry('BOM 1')];BLD.activeBom=0; loadTmpl(id); BLD.step=2; go('build'); }

function cloneBom(id) {
  const t=gBom(id); if(!t) return;
  var tc=JSON.parse(JSON.stringify(t)); tc.id='bom_'+uid(); tc.n='Copy of '+t.n; var c=tc;
  DB.boms.push(c); persistDB(); go('masters'); toast('✓ Cloned: '+c.n);
}

function addBomTmpl() {
  openMo('New BOM Template',`
    <div style="display:flex;flex-direction:column;gap:10px">
      <div><span class="lbl">Template Name</span><input id="nt-n" placeholder="DCDB 3IN3OUT 3FST 1000V"></div>
      <div class="gr2">
        <div><span class="lbl">Category</span><select id="nt-cat"><option>DCDB</option><option>ACDB</option><option>ACDB+NVR</option></select></div>
        <div><span class="lbl">Specs</span><input id="nt-sp" placeholder="20.9 KW · 1000V"></div>
      </div>
    </div>`,
  ()=>{
    const name=document.getElementById('nt-n').value.trim();
    if(!name){toast(' Enter template name');return;}
    DB.boms.push({id:'bom_'+uid(),n:name,cat:document.getElementById('nt-cat').value,specs:document.getElementById('nt-sp').value,items:[]});
    closeMo(); go('masters'); toast('✓ Template created');
  });
}

function editBomTmpl(id) {
  const t=gBom(id); if(!t) return;
  openMo('Edit Template: '+t.n,`
    <div style="display:flex;flex-direction:column;gap:10px">
      <div><span class="lbl">Name</span><input id="et-n" value="${esc(t.n)}"></div>
      <div><span class="lbl">Specs</span><input id="et-sp" value="${esc(t.specs)}"></div>
      <div><span class="lbl">Category</span><select id="et-cat"><option${t.cat==='DCDB'?' selected':''}>DCDB</option><option${t.cat==='ACDB'?' selected':''}>ACDB</option><option${t.cat==='ACDB+NVR'?' selected':''}>ACDB+NVR</option></select></div>
    </div>`,
  ()=>{
    t.n=document.getElementById('et-n').value;
    t.specs=document.getElementById('et-sp').value;
    t.cat=document.getElementById('et-cat').value;
    closeMo(); go('masters'); toast('✓ Updated');
  });
}

function deleteBomTmpl(id) { delBomTmpl(id); }
function delBomTmpl(id) {
  var inUse = BLD.boms && BLD.boms.some(function(b){return b.tmplId===id;});
  var msg = 'Delete this BOM template?'+(inUse?' \u26a0 It is currently loaded in your active estimate.':'');
  if(!confirm(msg)) return;
  DB.boms = DB.boms.filter(function(b){return b.id!==id;});
  go('masters'); persistDB();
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
  // Original openMo body below:
  _moTrigger = document.activeElement || null;
  document.getElementById('mo-h').textContent = title;
  var _moov=document.querySelector('.mo-ov');
  if(_moov){_moov.setAttribute('aria-label', title);_moov.removeAttribute('aria-hidden');}
  document.getElementById('mo-b').innerHTML = body;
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
  // UI System settings
  uiShape:    'rounded',   // rounded | soft | sharp
  btnStyle:   'solid',     // solid | outline | gradient | glass
  animSpeed:  'normal',    // off | fast | normal | slow
  fontFamily: 'system',    // system | inter | roboto | mono
  fontScale:  1.0,
  sidebarMode:'show',      // show | hide | auto
  sidebarBg:  'solid',     // solid | gradient
  bgType:     'solid',     // solid | gradient | corporate | minimal | dark | nature | abstract
  openNewTab: false,
  density:    'comfortable', // compact | comfortable | spacious
  // App settings
  gstRate:       18,
  dateFormat:    'DD/MM/YYYY',   // DD/MM/YYYY | MM/DD/YYYY | YYYY-MM-DD
  confirmDelete: true,
  denseTables:   false,
  toastDuration: 3000,           // ms
  csvSep:        ',',            // , or ;
  autoSaveInt:   90,             // seconds
  showGST:       true,
  roundTotals:   false,
  defaultDisc:   0,
};

/* =====================================================
   ML - Master Lists: dropdowns across the app
===================================================== */
var ML = {
  customerTypes: ['Installer','EPC Contractor','Distributor','Retailer','Trader','Government','Individual','Other'],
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

/* ═══════════════════════════════════════════════════════════════
   SND — Interaction Sound Engine (Web Audio API, no CDN)
   Synthesises short tones for UI events. Persists via localStorage.
═══════════════════════════════════════════════════════════════ */
var SND = {
  enabled: true,
  volume:  0.4,
  theme:   'crystal',   // crystal | soft | bold | minimal | off
  events: {
    save:   true,   // quote / profile saved
    quote:  true,   // new quote created
    add:    true,   // BOM / item added
    remove: true,   // item removed
    error:  true,   // validation error
    toast:  false,  // general toast
    modal:  false,  // modal open
    nav:    false,  // page navigation
  },
  _ctx: null,

  _resume: function() {
    if (!SND._ctx) {
      try { SND._ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) { return; }
    }
    if (SND._ctx && SND._ctx.state === 'suspended') {
      try { SND._ctx.resume(); } catch(e) {}
    }
  },
  _unlock: false,

  play: function(type) {
    if (!SND.enabled || SND.theme === 'off') return;
    if (SND.events.hasOwnProperty(type) && SND.events[type] === false) return;
    SND._resume();
    var ctx = SND._ctx;
    if (!ctx) return;
    // If context just resumed, schedule notes slightly ahead to avoid glitches
    var now = ctx.currentTime + (ctx.state !== 'running' ? 0.05 : 0);
    var vol = Math.max(0, Math.min(1, SND.volume));

    // Note definitions per theme: {f:freq, t:attack, d:decay}
    var defs = {
      crystal: {
        save:   [{f:880,t:.07,d:.22},{f:1108,t:.07,d:.20}],
        quote:  [{f:523,t:.06,d:.16},{f:659,t:.06,d:.16},{f:784,t:.06,d:.20}],
        add:    [{f:660,t:.05,d:.15}],
        remove: [{f:440,t:.06,d:.14},{f:330,t:.06,d:.13}],
        error:  [{f:220,t:.08,d:.18},{f:185,t:.08,d:.17}],
        toast:  [{f:600,t:.05,d:.13}],
        modal:  [{f:740,t:.04,d:.11}],
        nav:    [{f:500,t:.04,d:.10}],
      },
      soft: {
        save:   [{f:440,t:.10,d:.28},{f:550,t:.09,d:.25}],
        quote:  [{f:330,t:.09,d:.22},{f:415,t:.09,d:.22},{f:523,t:.09,d:.26}],
        add:    [{f:415,t:.08,d:.20}],
        remove: [{f:330,t:.08,d:.18},{f:262,t:.08,d:.17}],
        error:  [{f:165,t:.10,d:.24},{f:147,t:.10,d:.22}],
        toast:  [{f:370,t:.07,d:.17}],
        modal:  [{f:466,t:.06,d:.15}],
        nav:    [{f:330,t:.05,d:.11}],
      },
      bold: {
        save:   [{f:880,t:.05,d:.14},{f:1320,t:.05,d:.13}],
        quote:  [{f:660,t:.04,d:.12},{f:990,t:.04,d:.11},{f:1320,t:.04,d:.13}],
        add:    [{f:990,t:.04,d:.11}],
        remove: [{f:440,t:.05,d:.11},{f:330,t:.05,d:.11}],
        error:  [{f:165,t:.06,d:.13},{f:110,t:.06,d:.13}],
        toast:  [{f:880,t:.04,d:.10}],
        modal:  [{f:660,t:.04,d:.08}],
        nav:    [{f:660,t:.04,d:.08}],
      },
      minimal: {
        save:   [{f:800,t:.04,d:.11}],
        quote:  [{f:700,t:.04,d:.10}],
        add:    [{f:600,t:.04,d:.08}],
        remove: [{f:400,t:.04,d:.08}],
        error:  [{f:200,t:.05,d:.10}],
        toast:  [{f:500,t:.03,d:.07}],
        modal:  [{f:600,t:.03,d:.06}],
        nav:    [{f:500,t:.03,d:.06}],
      },
    };

    var oscType = SND.theme === 'bold' ? 'sawtooth' : (SND.theme === 'minimal' ? 'sine' : 'triangle');
    var th = defs[SND.theme] || defs.crystal;
    var notes = th[type] || th.toast || [{f:600,t:.05,d:.12}];
    var delay = 0;
    notes.forEach(function(n) {
      var osc  = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = oscType;
      osc.frequency.setValueAtTime(n.f, now + delay);
      gain.gain.setValueAtTime(0, now + delay);
      gain.gain.linearRampToValueAtTime(vol * 0.18, now + delay + n.t * 0.35);
      gain.gain.linearRampToValueAtTime(vol * 0.14, now + delay + n.t);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + n.d);
      osc.start(now + delay);
      osc.stop(now + delay + n.d + 0.02);
      delay += n.t;
    });
  },

  preview: function() { SND.play('save'); },

  load: function() {
    try {
      var s = JSON.parse(localStorage.getItem('ms_snd') || 'null');
      if (!s) return;
      if (s.enabled !== undefined) SND.enabled = !!s.enabled;
      if (s.volume  !== undefined && !isNaN(+s.volume)) SND.volume = Math.max(0, Math.min(1, +s.volume));
      if (s.theme   !== undefined) SND.theme  = s.theme;
      if (s.events  !== undefined) Object.assign(SND.events, s.events);
    } catch(e) {}
  },

  save: function() {
    try {
      localStorage.setItem('ms_snd', JSON.stringify({
        enabled: SND.enabled,
        volume:  SND.volume,
        theme:   SND.theme,
        events:  SND.events,
      }));
    } catch(e) {}
  },
};

function _rAppSettings() {
  function _ssel(id, val, opts) {
    return '<select id="'+id+'" class="finp" style="width:auto" onchange="syncCOFromForm()" oninput="syncCOFromForm()">'+
      opts.map(function(o){return '<option value="'+o[0]+'"'+(String(val)===String(o[0])?' selected':'')+'>'+o[1]+'</option>';}).join('')+
    '</select>';
  }
  function _stgl(id, val, onchg) {
    return '<label class="tgl"><input type="checkbox" id="'+id+'" '+(val?'checked':'')+' onchange="'+onchg+';SND.play(\'add\')"><span class="tgl-s"></span></label>';
  }
  function _srow(label, desc, ctrl) {
    return '<div class="appl-section-row">' +
      '<div class="appl-row-l"><div class="appl-row-t">'+label+'</div><div class="appl-row-d">'+desc+'</div></div>' +
      '<div class="appl-row-r">'+ctrl+'</div>' +
    '</div>';
  }
  return '' +
    /* ── UI Design System ── */
    '<span class="appl-group" style="margin-top:0"> UI Design System</span>'+
    '<div class="appl-section">'+
      '<div class="appl-section-hdr">Shape &amp; Style</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Button &amp; Card Shape</div>'+
          '<div class="appl-row-d">Controls radius of all UI components globally</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-shape-seg">'+
            ['rounded','soft','sharp'].map(function(s){              return '<button class="appl-seg-btn'+(CO.uiShape===s?' on':'')+'" onclick="applyUIShape(\''+s+'\');document.querySelectorAll(\'#ui-shape-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s.charAt(0).toUpperCase()+s.slice(1)+'</button>';            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Button Style</div>'+
          '<div class="appl-row-d">Solid, Outline, Gradient or Glass</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-btn-seg">'+
            ['solid','outline','gradient','glass'].map(function(s){              return '<button class="appl-seg-btn'+(CO.btnStyle===s?' on':'')+'" onclick="applyBtnStyle(\''+s+'\');document.querySelectorAll(\'#ui-btn-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s.charAt(0).toUpperCase()+s.slice(1)+'</button>';            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Animation Speed</div>'+
          '<div class="appl-row-d">Controls all hover and transition animations</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-anim-seg">'+
            ['off','fast','normal','slow'].map(function(s){              return '<button class="appl-seg-btn'+(CO.animSpeed===s?' on':'')+'" onclick="applyAnimSpeed(\''+s+'\');document.querySelectorAll(\'#ui-anim-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s.charAt(0).toUpperCase()+s.slice(1)+'</button>';            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Open Links in New Tab</div>'+
          '<div class="appl-row-d">Sidebar nav opens pages in a new browser tab</div></div>'+
        '<div class="appl-row-r">'+
          '<label class="tgl"><input type="checkbox" id="co-newtab" '+(CO.openNewTab?'checked':'')+' onchange="CO.openNewTab=this.checked;SND.save()">'+
          '<span class="tgl-s"></span></label>'+
        '</div>'+
      '</div>'+
    '</div>'+
    /* ── Typography ── */
    '<span class="appl-group" style="margin-top:16px"> Typography</span>'+
    '<div class="appl-section">'+
      '<div class="appl-section-hdr">Font &amp; Size</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Font Family</div></div>'+
        '<div class="appl-row-r">'+
          '<select id="co-font" onchange="applyFontFamily(this.value)" style="font-size:12px;border:1.5px solid var(--bdr);border-radius:var(--ui-r);padding:5px 8px;background:var(--sf);color:var(--t1);cursor:pointer">'+
            [['system','System (SF Pro)'],['inter','Inter'],['roboto','Roboto'],['mono','Monospace']].map(function(f){
              return '<option value="'+f[0]+'"'+(CO.fontFamily===f[0]?' selected':'')+'>'+f[1]+'</option>';
            }).join('')+
          '</select>'+
        '</div>'+
      '</div>'+
    '</div>'+
    /* ── Background ── */
    '<span class="appl-group" style="margin-top:16px"> Background &amp; Appearance</span>'+
    '<div class="appl-section">'+
      '<div class="appl-section-hdr">Background Preset</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Main Background</div>'+
          '<div class="appl-row-d">Sets the app background style</div></div>'+
        '<div class="appl-row-r" style="flex-direction:column;align-items:flex-start;gap:5px">'+
          [['solid','&#9632; Solid (Default)'],['gradient','&#9641; Subtle Gradient'],['corporate','&#127970; Corporate'],['minimal','&#9744; Minimal White'],['dark','&#127769; Dark Mode'],['nature','&#127807; Nature'],['abstract','&#127752; Abstract']].map(function(b){
            return '<button onclick="applyBgType(\''+b[0]+'\')" style="font-size:11px;padding:4px 10px;border:1.5px solid var(--bdr);border-radius:var(--ui-r);background:'+(CO.bgType===b[0]?'var(--A);color:#fff':'var(--s1);color:var(--t1)')+';cursor:pointer;font-family:inherit;margin-bottom:2px">'+b[1]+'</button>';
          }).join('')+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Sidebar Mode</div>'+
          '<div class="appl-row-d">Show, hide or auto-hide the sidebar</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-sidebar-seg">'+
            [['show','Show'],['hide','Hide'],['auto','Auto']].map(function(s){
              return '<button class="appl-seg-btn'+(CO.sidebarMode===s[0]?' on':'')+'" onclick="applySidebarMode(\''+s[0]+'\');document.querySelectorAll(\'#ui-sidebar-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s[1]+'</button>';
            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Layout Density</div>'+
          '<div class="appl-row-d">Compact, Comfortable, or Spacious layout</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-density-seg">'+
            [['compact','Compact'],['comfortable','Default'],['spacious','Spacious']].map(function(s){
              return '<button class="appl-seg-btn'+((CO.density||'comfortable')===s[0]?' on':'')+'" onclick="applyDensity(\''+s[0]+'\');document.querySelectorAll(\'#ui-density-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s[1]+'</button>';
            }).join('')+
          '</div>'+
        '</div>'+
      '</div>'+
      '<div class="appl-section-row">'+
        '<div class="appl-row-l"><div class="appl-row-t">Sidebar Style</div>'+
          '<div class="appl-row-d">Background style of the navigation sidebar</div></div>'+
        '<div class="appl-row-r">'+
          '<div class="appl-seg" id="ui-sidebarbg-seg">'+
            [['','Default'],['gradient','Gradient'],['dark','Dark']].map(function(s){
              return '<button class="appl-seg-btn'+((CO.sidebarBg||'')===s[0]?' on':'')+'" onclick="applySidebarBg(\''+s[0]+'\');document.querySelectorAll(\'#ui-sidebarbg-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});this.classList.add(\'on\')">'+s[1]+'</button>';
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
        _stgl('co-confirm-del', CO.confirmDelete!==false, 'CO.confirmDelete=this.checked;syncCOFromForm()')) +
      _srow('Dense Table Rows', 'Use compact row height in all tables for more data on screen',
        _stgl('co-dense', !!CO.denseTables, 'CO.denseTables=this.checked;syncCOFromForm()')) +
      _srow('Show GST on Quotes', 'Include GST calculation in quote summary panels',
        _stgl('co-show-gst', CO.showGST!==false, 'CO.showGST=this.checked;syncCOFromForm()')) +
      _srow('Round Totals', 'Round all quote totals to nearest rupee',
        _stgl('co-round', !!CO.roundTotals, 'CO.roundTotals=this.checked;syncCOFromForm()')) +
      _srow('Auto-Save Interval', 'How often to auto-save your draft estimate (seconds)',
        '<input type="number" id="co-autosave" min="30" max="600" value="'+(CO.autoSaveInt||90)+'" style="width:80px" class="finp" oninput="CO.autoSaveInt=+this.value;syncCOFromForm()"> s') +
    '</div>' +
    /* ── Quote Defaults ── */
    '<span class="appl-group" style="margin-top:20px"> Quote Defaults</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">Applied to every new estimate</div>' +
      _srow('GST Rate %', 'Default GST percentage applied when GST is toggled on',
        '<input type="number" id="co-gst-rate" min="0" max="28" value="'+(CO.gstRate||18)+'" style="width:70px" class="finp" oninput="syncCOFromForm()"> %') +
      _srow('Default Discount %', 'Pre-fill discount percentage on all new quotes',
        '<input type="number" id="co-default-disc" min="0" max="50" value="'+(CO.defaultDisc||0)+'" style="width:70px" class="finp" oninput="syncCOFromForm()"> %') +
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
          [',','Comma ( , )'],[';','Semicolon ( ; )'],['\\t','Tab']
        ])) +
    '</div>';
}

function _rSndSettings() {
  var themeList = ['crystal','soft','bold','minimal','off'];
  var eventList = [
    ['save',   'Quote &amp; Profile Save', 'When a quote or profile is saved successfully'],
    ['quote',  'New Quote Created',        'When a new estimate is started'],
    ['add',    'Item / BOM Added',         'When a BOM template or line item is added'],
    ['remove', 'Item Removed',             'When an item or BOM is deleted'],
    ['error',  'Validation Error',         'For warnings and validation failures'],
    ['toast',  'General Notifications',    'For informational toast messages'],
    ['modal',  'Modal / Dialog Open',      'When a modal or dialog opens'],
    ['nav',    'Page Navigation',          'When switching between pages'],
  ];

  var themeSeg = themeList.map(function(t) {
    return '<button class="appl-seg-btn' + (SND.theme === t ? ' on' : '') + '" ' +
      'onclick="SND.theme=\'' + t + '\';SND.save();' +
      'document.querySelectorAll(\'#snd-theme-seg .appl-seg-btn\').forEach(function(b){b.classList.remove(\'on\')});' +
      'this.classList.add(\'on\');' +
      'setTimeout(function(){if(SND.theme!==\'off\')SND.preview();},80)">' +
      t.charAt(0).toUpperCase() + t.slice(1) +
    '</button>';
  }).join('');

  var evRows = eventList.map(function(ev) {
    return '<div class="appl-section-row">' +
      '<div class="appl-row-l">' +
        '<div class="appl-row-t">' + ev[1] + '</div>' +
        '<div class="appl-row-d">' + ev[2] + '</div>' +
      '</div>' +
      '<label class="tgl">' +
        '<input type="checkbox" ' + (SND.events[ev[0]] ? 'checked' : '') +
          ' onchange="SND.events[\'' + ev[0] + '\']=this.checked;SND.save()">' +
        '<span class="tgl-s"></span>' +
      '</label>' +
    '</div>';
  }).join('');

  return '' +
    '<span class="appl-group" style="margin-top:26px">&#x1F50A; Sound &amp; Notifications</span>' +

    /* ── Sound master card ── */
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">Interaction Sounds</div>' +

      /* Enable row */
      '<div class="appl-section-row">' +
        '<div class="appl-row-l">' +
          '<div class="appl-row-t">Enable Sounds</div>' +
          '<div class="appl-row-d">Subtle audio feedback for saves, actions and alerts</div>' +
        '</div>' +
        '<div class="appl-row-r" style="gap:10px">' +
          '<div class="snd-bar' + (SND.enabled ? '' : ' muted') + '" id="snd-anim">' +
            '<span></span><span></span><span></span><span></span>' +
          '</div>' +
          '<label class="tgl">' +
            '<input type="checkbox" id="snd-on" ' + (SND.enabled ? 'checked' : '') +
              ' onchange="SND.enabled=this.checked;SND.save();' +
              'var a=document.getElementById(\'snd-anim\');' +
              'if(a)a.className=\'snd-bar\'+(this.checked?\'\':' + '\' muted\');">' +
            '<span class="tgl-s"></span>' +
          '</label>' +
        '</div>' +
      '</div>' +

      /* Volume row */
      '<div class="appl-section-row">' +
        '<div class="appl-row-l">' +
          '<div class="appl-row-t">Volume</div>' +
          '<div class="appl-row-d">Controls the loudness of all interaction sounds</div>' +
        '</div>' +
        '<div class="appl-row-r" style="gap:6px;min-width:210px">' +
          '<span style="font-size:13px;opacity:.6">&#x1F508;</span>' +
          '<input type="range" min="0" max="100" value="' + Math.round(SND.volume * 100) + '" ' +
            'style="width:100px;accent-color:var(--A)" ' +
            'oninput="SND.volume=+this.value/100;' +
              'var v=document.getElementById(\'snd-vol-v\');if(v)v.textContent=this.value+\'%\';' +
              'SND.save()">' +
          '<span style="font-size:13px">&#x1F50A;</span>' +
          '<div class="appl-slider-pill" id="snd-vol-v">' + Math.round(SND.volume * 100) + '%</div>' +
        '</div>' +
      '</div>' +

      /* Theme row */
      '<div class="appl-section-row" style="flex-wrap:wrap;gap:10px">' +
        '<div class="appl-row-l">' +
          '<div class="appl-row-t">Sound Theme</div>' +
          '<div class="appl-row-d">Choose the character of all UI sounds</div>' +
        '</div>' +
        '<div class="appl-row-r">' +
          '<div class="appl-seg" id="snd-theme-seg">' + themeSeg + '</div>' +
        '</div>' +
      '</div>' +

      /* Preview row */
      '<div class="appl-section-row">' +
        '<div class="appl-row-l">' +
          '<div class="appl-row-t">Preview Sound</div>' +
          '<div class="appl-row-d">Test your current theme and volume setting</div>' +
        '</div>' +
        '<div class="appl-row-r">' +
          '<button class="sm bA" onclick="SND.preview()" style="gap:6px">&#x25B6; Play</button>' +
        '</div>' +
      '</div>' +
    '</div>' +

    /* ── Per-event card ── */
    '<span class="appl-group" style="margin-top:18px">&#x1F514; Per-Event Controls</span>' +
    '<div class="appl-section">' +
      '<div class="appl-section-hdr">Choose which actions trigger a sound</div>' +
      evRows +
    '</div>';
}

function rProfile() {
  var logoPreview = CO.logoData
    ? '<img src="'+CO.logoData+'" style="max-height:80px;max-width:200px;object-fit:contain;border-radius:var(--ui-r);border:1.5px solid var(--bd2);padding:8px;background:#fff" alt="\'+esc(CO.name||\'Company Logo\')+\'" >'
    : '<div style="width:200px;height:80px;border:2px dashed var(--bdr);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--t3);font-size:12px;flex-direction:column;gap:4px"><span style="font-size:24px"></span><span>No logo uploaded</span></div>';

  return '<div style="max-width:900px">'+

    /* ── PAGE HEADER ── */
    '<div class="flex ic jb mb4">'+
      '<div>'+
        '<div style="font-size:18px;font-weight:800;color:var(--t0)">Company Profile</div>'+
        '<div style="font-size:12.5px;color:var(--t2);margin-top:3px">Used on all quotations, proforma invoices and print headers</div>'+
    '<div id="co-save-status" class="tx-xs mt1 tx-m">&nbsp;</div>'+
      '<div style="margin-top:6px;display:flex;align-items:center;gap:8px">'+
        (function(){
          var sc=0;
          if(CO.name)sc++;if(CO.address)sc++;if(CO.phone)sc++;
          if(CO.gstin)sc++;if(CO.bank)sc++;if(CO.logoData)sc++;
          if(CO.email)sc++;if(CO.upi)sc++;
          var pct=Math.round(sc/8*100);
          return '<div style="height:4px;width:90px;background:var(--s3);border-radius:2px;overflow:hidden">'+
            '<div style="height:100%;background:'+(pct>=80?'var(--T)':'var(--A)')+';width:'+pct+'%;border-radius:2px"></div>'+
          '</div><span style="font-size:11px;color:var(--t2)">'+pct+'% profile complete</span>';
        })()+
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
              pFld('Default Margin %','co-mgnd',CO.marginDefault||20,"CO.marginDefault=Math.max(0,+this.value)||20",'e.g. 20')+
              pFld('Quote Prefix','co-qpfx',CO.quotePrefx,"CO.quotePrefx=this.value",'Q')+
            '</div>'+
            pFld('Payment Terms','co-terms',CO.termsDefault,"CO.termsDefault=this.value",'70% Advance + 30% Before Dispatch')+
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px">'+
              pFld('Delivery Timeline','co-del',CO.deliveryDefault,"CO.deliveryDefault=this.value",'7-8 Working Days')+
              pFld('Quote Validity','co-val',CO.validityDefault,"CO.validityDefault=this.value",'30 Days')+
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
    _rSndSettings()+
    '<div style="display:flex;justify-content:flex-end;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button onclick="saveCoProfile()" class="bA" style="padding:9px 22px;border-radius:var(--r2);cursor:pointer;font-size:13px;font-weight:700;font-family:inherit;display:flex;align-items:center;gap:6px">\u2713 Save Profile</button>'+
    '</div>'+
  '</div>';
}

function pFldSel(label, id, val, opts, onchange) {
  var ev = onchange ? (' oninput="' + onchange + '" onchange="' + onchange + '"') : '';
  return '<div><span class="lbl">' + label + '</span>'
    + '<select id="' + id + '" class="finp" style="margin-top:3px"' + ev + '>'
    + opts.map(function(o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(v) + '"' + (String(val) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select></div>';
}
function pFldTA(label, id, val, placeholder, rows) {
  return '<div><span class="lbl">' + label + '</span>'
    + '<textarea id="' + id + '" class="finp" rows="' + (rows || 2) + '" placeholder="' + (placeholder || '') + '" style="margin-top:3px;resize:vertical">' + esc(val || '') + '</textarea></div>';
}
function pFld(label, id, val, onchange, placeholder) {
  return '<div><span class="lbl">'+label+'</span>' +
    '<input id="'+id+'" class="finp" value="'+esc(val||'')+'" placeholder="'+(placeholder||'')+'" oninput="'+onchange+'" ' +
    'style="margin-top:3px" ' +
    '>'+
    '</div>';
}

function logoPos(val, label, current) {
  var on = (current === val);
  return '<label style="display:flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;padding:7px 10px;background:'+(on?'var(--Alt)':'var(--s1)')+';border:1.5px solid '+(on?'var(--A)':'var(--bdr)')+';border-radius:var(--r);font-size:12.5px;font-weight:'+(on?'700':'500')+';transition:.12s" onclick="CO.logoPos=\''+val+'\';go(\'profile\')">'+
    '<input type="radio" name="co-lp" value="'+val+'"'+(on?' checked':'')+' style="accent-color:var(--A)"> '+label+'</label>';
}

function syncCOFromForm() {
  var m={'co-name':'name','co-tag':'tagline','co-gst':'gstin','co-addr':'address',
         'co-ph':'phone','co-em':'email','co-web':'website','co-bank':'bank',
         'co-ifsc':'ifsc','co-upi':'upi','co-city':'city',
         'co-qpfx':'quotePrefx',
         'co-terms':'termsDefault','co-del':'deliveryDefault',
         'co-val':'validityDefault','co-note':'noteDefault'};
  var _mgEl = document.getElementById('co-mgnd');
  if (_mgEl) CO.marginDefault = +_mgEl.value||20;
  var _setMap = {
    'co-gst-rate':'gstRate','co-date-fmt':'dateFormat','co-csv-sep':'csvSep',
    'co-autosave':'autoSaveInt','co-toast-dur':'toastDuration','co-default-disc':'defaultDisc'
  };
  Object.keys(_setMap).forEach(function(id){
    var el=document.getElementById(id); if(el) CO[_setMap[id]]=isNaN(+el.value)?el.value:+el.value;
  });
  var _chkMap={'co-confirm-del':'confirmDelete','co-dense':'denseTables','co-show-gst':'showGST','co-round':'roundTotals'};
  Object.keys(_chkMap).forEach(function(id){
    var el=document.getElementById(id); if(el) CO[_chkMap[id]]=el.checked;
  });
  Object.keys(m).forEach(function(id){var el=document.getElementById(id);if(el)CO[m[id]]=el.value;});
}

function saveCoProfile(){
  if(PAGE!=='profile'){toast('\u26a0 Go to Company Profile to save.');return;}
  syncCOFromForm();
  // Persist to localStorage
  try {
    var saved = {
      name: document.getElementById('co-name')     ? document.getElementById('co-name').value     : CO.name,
      tagline: document.getElementById('co-tag')   ? document.getElementById('co-tag').value       : CO.tagline,
      address: document.getElementById('co-addr')  ? document.getElementById('co-addr').value      : CO.address,
      phone:   document.getElementById('co-ph')    ? document.getElementById('co-ph').value        : CO.phone,
      email:   document.getElementById('co-em')    ? document.getElementById('co-em').value        : CO.email,
      website: document.getElementById('co-web')   ? document.getElementById('co-web').value       : CO.website,
      gstin:   document.getElementById('co-gst')   ? document.getElementById('co-gst').value       : CO.gstin,
      bank:    document.getElementById('co-bank')  ? document.getElementById('co-bank').value      : CO.bank,
      ifsc:    document.getElementById('co-ifsc')  ? document.getElementById('co-ifsc').value      : CO.ifsc,
      upi:     document.getElementById('co-upi')   ? document.getElementById('co-upi').value       : (CO.upi||''),
      city:    document.getElementById('co-city')  ? document.getElementById('co-city').value      : (CO.city||''),
      quotePrefx:      document.getElementById('co-qpfx')  ? document.getElementById('co-qpfx').value  : CO.quotePrefx,
      termsDefault:    document.getElementById('co-terms') ? document.getElementById('co-terms').value : CO.termsDefault,
      deliveryDefault: document.getElementById('co-del')   ? document.getElementById('co-del').value   : CO.deliveryDefault,
      marginDefault:   document.getElementById('co-mgnd') ? +document.getElementById('co-mgnd').value||20 : (CO.marginDefault||20),
      gstRate:         CO.gstRate||18,
      dateFormat:      CO.dateFormat||'DD/MM/YYYY',
      csvSep:          CO.csvSep||',',
      autoSaveInt:     CO.autoSaveInt||90,
      toastDuration:   CO.toastDuration||3000,
      defaultDisc:     CO.defaultDisc||0,
      confirmDelete:   CO.confirmDelete!==false,
      denseTables:     !!CO.denseTables,
      showGST:         CO.showGST!==false,
      roundTotals:     !!CO.roundTotals,
      validityDefault: document.getElementById('co-val')   ? document.getElementById('co-val').value   : CO.validityDefault,
      noteDefault:     document.getElementById('co-note')  ? document.getElementById('co-note').value  : CO.noteDefault,
      logoData: CO.logoData,
      logoPos:  CO.logoPos,
    };
    // Sync all form fields first
    Object.assign(CO, saved);
    // Save logo separately (large data) and rest without logo
    try {
      localStorage.setItem(_ckey('co_logo'), saved.logoData || '');
    } catch(le) {
      // Logo too large for localStorage — store in memory only
      toast(' Logo saved in memory only (too large for browser storage)');
    }
    var savedNoLogo = Object.assign({}, saved, {logoData: '__ref__'});
    localStorage.setItem(_ckey('co'), JSON.stringify(savedNoLogo));
    SND.play('save');toast('✓ Company Profile saved');
    // Refresh preview in-place
    var hprev = document.getElementById('co-hdr-preview');
    if (hprev) hprev.innerHTML = coHeaderPreview();
  } catch(e) {
    toast(' Save failed: '+e.message);
  }
}

function loadCoProfile() {
  try {
    var saved = localStorage.getItem(_ckey('co'));
    if (!saved) saved = localStorage.getItem('ms_co');
    if (saved) {
      var parsed = JSON.parse(saved);
      if (parsed.logoData === '__ref__') {
        parsed.logoData = localStorage.getItem(_ckey('co_logo')) || localStorage.getItem('ms_co_logo') || '';
      }
      Object.assign(CO, parsed);
    }
  } catch(e) {}
  SND.load();
}


function refreshProfileStatus() {
  var el = document.getElementById('co-save-status');
  if (el) {
    var saved = !!localStorage.getItem('ms_co');
    el.textContent = saved ? '✓ Profile saved to browser' : ' Not yet saved — click Save Profile';
    el.style.color = saved ? 'var(--T)' : 'var(--A)';
  }
}

function fld(label, id, val, onchange, placeholder) {
  return '<div><span class="lbl">'+label+'</span>' +
    '<input id="'+id+'" value="'+esc(val||'')+'" placeholder="'+(placeholder||'')+'" oninput="'+onchange+'" ' +
    'style="border:1.5px solid var(--bdr);border-radius:var(--r2);padding:7px 10px;font-family:inherit;font-size:13px;color:var(--t0);background:var(--s1);width:100%;transition:.12s" ' +
    'onfocus="this.style.borderColor=\'var(--A)\'" onblur="this.style.borderColor=\'var(--bdr)\'"></div>';
}

function radioBtn(name, val, label, checked, onclick) {
  return '<label style="display:flex;align-items:center;gap:5px;cursor:pointer;padding:6px 10px;background:var(--s1);border:1.5px solid var(--bdr);border-radius:var(--r);font-size:12.5px;flex:1;justify-content:center;transition:.12s;'+(checked?'background:var(--Alt);border-color:var(--A);font-weight:600;':'')+'" onclick="'+onclick+';go(\'profile\')">' +
    '<input type="radio" name="'+name+'" value="'+val+'"'+(checked?' checked':'')+' style="accent-color:var(--A)"> '+label+'</label>';
}

function coHeaderPreview() {
  var logoHtml = CO.logoData ?
    '<img src="'+CO.logoData+'" style="max-height:50px;max-width:120px;object-fit:contain" alt="\'+esc(CO.name||\'Company Logo\')+\'" >' : '';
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
  var file = input.files[0];
  if (!file) return;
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
    img.onerror = function() { CO.logoData = raw; applyLogoPreview(); };
    img.src = raw;
    function applyLogoPreview() {
      var prev = document.getElementById('logo-preview');
      if (prev) prev.innerHTML = '<img src="'+CO.logoData+'" style="max-height:80px;max-width:200px;object-fit:contain;border-radius:var(--ui-r);border:1.5px solid var(--bd2);padding:8px;background:#fff" alt="\'+esc(CO.name||\'Company Logo\')+\'" >';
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
function calcAllBoms() {
  var totalCost = 0, totalSell = 0;
  if(!BLD||!BLD.boms||!BLD.boms.length)return {bomSummaries:[],totalCost:0,totalSell:0,fr:BLD.freight||0,oth:BLD.other||0,gstAmt:0,final:0};
  var bomSummaries = BLD.boms.map(function(bom) {
    var cost = 0;
    var bomMgn = (bom.margin !== null && bom.margin !== undefined) ? bom.margin : BLD.margin;
    var rows = (bom.items||[]).map(function(it) {
      var rate = effRate(it), tot = rate * it.qty;
      var itemMgn = (it.mr !== null && it.mr !== undefined) ? it.mr : bomMgn;
      cost += tot;
      return Object.assign({}, it, {rate:rate, tot:tot, itemMgn:itemMgn});
    });
    var unitSell = rows.reduce(function(s,r){ return s + r.rate*(1+r.itemMgn/100)*r.qty; }, 0);
    var bomQty   = (bom.qty && !isNaN(+bom.qty) && +bom.qty > 0) ? Math.round(+bom.qty) : 1;
    var unitCost = cost;
    var sell     = unitSell * bomQty;
    cost = cost * bomQty;
    totalCost += cost; totalSell += sell;
    return {bom:bom, rows:rows, cost:cost, unitCost:unitCost, unitSell:unitSell, sell:sell, bomQty:bomQty, miss:rows.filter(function(r){return r.rate===0;}).length};
  });
  var fr = BLD.freight||0, oth = BLD.other||0;
  var base = totalSell + fr + oth;
  var disc=Math.min(Math.max(+(BLD.discount||0),0),100);
  var discAmt=disc>0?Math.round(base*disc/100):0;
  var gstAmt = BLD.gst ? (base-discAmt)*0.18 : 0;
  return {bomSummaries:bomSummaries, totalCost:totalCost, totalSell:totalSell, fr:fr, oth:oth, gstAmt:gstAmt, discAmt:discAmt, disc:disc, final:base-discAmt+gstAmt};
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
function setBomMargin(idx,val){bldSnapDebounced('Set BOM margin');if(BLD.boms[idx])BLD.boms[idx].margin=val===''?null:Math.max(0,Math.min(100,+val||0));updSumNew();refreshPerBomPrices();}
function setBomQty(idx, val) {
  if (!BLD.boms[idx]) return;
  var newQty = Math.max(1, Math.round(+val) || 1);
  bldSnapDebounced('Set BOM qty');
  BLD.boms[idx].qty = newQty;
  // Sync the DOM input value so +/- buttons show correct number
  var qEl = document.getElementById('s3-bom-qty-' + idx);
  if (qEl && +qEl.value !== newQty) qEl.value = newQty;
  // Sync Step 2 qty inputs if currently on build page
  if (idx === BLD.activeBom && typeof PAGE !== 'undefined' && PAGE === 'build') {
    var s2Inputs = document.querySelectorAll('[id^="bom-qty-"]');
    if (s2Inputs.length > idx && +s2Inputs[idx].value !== newQty) s2Inputs[idx].value = newQty;
  }
  updSumNew();
  refreshPerBomPrices();
}

function setItemMgn(id,val){
  var _b=activeBOM(),it=(_b.items||[]).find(function(i){return i.id===id;});if(!it)return;
  bldSnapDebounced('Set margin');
  it.mr=(val===''||val===null)?null:Math.max(0,Math.min(100,+val));updSumNew();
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
function bomTabsHtml(){
  return BLD.boms.map(function(b,i){
    var cost=(b.items||[]).reduce(function(s,it){return s+effRate(it)*it.qty;},0);
    var isAct=i===BLD.activeBom;
    return '<div style="display:flex;align-items:center">'+
      '<div onclick="switchBOM('+i+')" style="padding:8px 14px 7px;cursor:pointer;font-size:12.5px;font-weight:'+(isAct?'700':'500')+';color:'+(isAct?'var(--A)':'var(--t2)')+';border-bottom:'+(isAct?'2.5px solid var(--A)':'2.5px solid transparent')+';white-space:nowrap;display:flex;align-items:center;gap:5px">'+
        esc(b.name)+'<span style="font-size:10.5px;opacity:.6;font-family:monospace">\u20b9'+fmt(cost)+'</span>'+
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
  // Works for both DB.boms template and BLD.boms[i] entry
  var items = bomOrTmpl.items || [];
  var mgn   = (marginPct !== undefined && marginPct !== null) ? marginPct : BLD.margin;
  if (items.length === 0) return '<div style="text-align:center;padding:20px;color:var(--t3)">No components</div>';

  var totalCost = 0, totalSell = 0;
  var rows = items.map(function(it, i) {
    var p    = gPr(it.pid),  b = gB(it.bid);
    var rate = effRate(it) || (it.rate ? it.rate : (gP(it.bid, it.pid)||0));
    var cost = rate * it.qty;
    var itemMgn = (it.mr !== null && it.mr !== undefined) ? it.mr : mgn;
    var sell = rate * it.qty * (1 + itemMgn/100);
    totalCost += cost; totalSell += sell;
    return '<tr style="border-bottom:1px solid var(--bdr)">' +
      '<td style="padding:7px 10px;color:var(--t3);font-size:11px;text-align:center">'+(i+1)+'</td>'+
      '<td style="padding:7px 10px">' +
        '<div style="font-weight:600;font-size:12.5px;color:var(--t0)">'+(p?esc(p.n):it.pid)+'</div>'+
        (p&&p.spec?'<div style="font-size:10px;color:var(--t3);margin-top:1px">'+esc(p.spec)+'</div>':'')+
      '</td>'+
      '<td style="padding:7px 10px;font-size:12px;color:var(--t2)">'+(b?esc(b.n):it.bid)+'</td>'+
      '<td style="padding:7px 10px;text-align:center;font-weight:600">'+it.qty+'</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;color:var(--t2)">\u20b9'+fmt(rate)+'</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;font-weight:600;color:var(--t0)">\u20b9'+fmt(cost)+'</td>'+
      '<td style="padding:7px 10px;text-align:center;font-size:12px;color:var(--A)">'+itemMgn+'%</td>'+
      '<td style="padding:7px 10px;text-align:right;font-family:monospace;font-size:12.5px;font-weight:700;color:var(--T)">\u20b9'+fmt(sell)+'</td>'+
    '</tr>';
  }).join('');

  var marginPct2 = totalCost > 0 ? Math.round((totalSell - totalCost) / totalCost * 100) : 0;

  return '<div style="overflow-x:auto">'+
    '<table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
      '<thead><tr style="background:var(--s2);border-bottom:2px solid var(--bdr)">'+
        '<th style="padding:7px 10px;text-align:center;width:28px;font-size:10px;font-weight:700;color:var(--t2)">#</th>'+
        '<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--t2)">Component</th>'+
        '<th style="padding:7px 10px;text-align:left;font-size:10px;font-weight:700;color:var(--t2);width:90px">Brand</th>'+
        '<th style="padding:7px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--t2);width:40px">Qty</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--t2);width:80px">Rate \u20b9</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--t2);width:90px">Cost \u20b9</th>'+
        '<th style="padding:7px 10px;text-align:center;font-size:10px;font-weight:700;color:var(--A);width:55px">Mgn%</th>'+
        '<th style="padding:7px 10px;text-align:right;font-size:10px;font-weight:700;color:var(--T);width:90px">Sell \u20b9</th>'+
      '</tr></thead>'+
      '<tbody>'+rows+'</tbody>'+
      '<tfoot>'+
        '<tr style="background:var(--s2);border-top:2px solid var(--bdr)">'+
          '<td colspan="4" style="padding:8px 10px;font-weight:800;color:var(--t0)">TOTAL</td>'+
          '<td style="padding:8px 10px;text-align:right;font-size:10px;color:var(--t3)">'+items.length+' items</td>'+
          '<td style="padding:8px 10px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:var(--t0)">\u20b9'+fmt(totalCost)+'</td>'+
          '<td style="padding:8px 10px;text-align:center;font-size:12px;font-weight:700;color:var(--A)">'+marginPct2+'%</td>'+
          '<td style="padding:8px 10px;text-align:right;font-family:monospace;font-size:14px;font-weight:800;color:var(--T)">\u20b9'+fmt(totalSell)+'</td>'+
        '</tr>'+
      '</tfoot>'+
    '</table>'+
  '</div>';
}

function showBomBreakdown(tmplId) {
  var t = gBom(tmplId); if (!t) return;
  var cost = t.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
  openMo(
    '\ud83d\udcca Cost Breakdown \u2014 '+esc(t.n),
    '<div style="font-size:12px;color:var(--t2);margin-bottom:10px">'+esc(t.specs)+'</div>'+
    bomCostBreakdown(t, BLD.margin),
    null
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='780px';},30);
}

function showBomBreakdownForQuote(bomIdx) {
  var bom = BLD.boms[bomIdx]; if (!bom) return;
  var mgn = (bom.margin!==null&&bom.margin!==undefined) ? bom.margin : BLD.margin;
  openMo(
    '\ud83d\udcca Cost Breakdown \u2014 '+esc(bom.name),
    bomCostBreakdown(bom, mgn),
    null
  );
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='780px';},30);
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
    'oninput="tmplSearch=this.value;go(\'build\')" '+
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
        var cost=t.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
        var _mp=t.items.filter(function(i){return !gP(i.bid,i.pid);}).length;
        var already=addedIds.indexOf(t.id)>=0;
        var bg=already?'var(--Tlt)':'var(--s1)';
        var bdr=already?'var(--T)':'var(--bdr)';
        var col=already?'var(--T)':'var(--Adk)';
        return '<div class="tc'+(already?' tc-added':'')+'">'+
          '<div class="tc-cat">'+esc(t.cat)+(_mp?' <span class="badge badge-err" style="font-size:9px;padding:1px 4px">'+_mp+' unpriced</span>':'')+'</div>'+
          '<div class="tc-name">'+esc(t.n)+'</div>'+
          '<div class="tc-spec">'+esc(t.specs)+'</div>'+
          '<div class="tc-cost">\u20b9'+fmt(cost)+' landing</div>'+
          '<div class="tc-actions">'+
            '<button class="tc-btn-add'+(already?' tc-btn-added':'')+' sm" onclick="s1AddBom(this.dataset.id)" data-id="'+t.id+'">'+(already?'Added':'+ Add to Quote')+'</button>'+
            '<button class="tc-btn-prev sm" onclick="s1Preview(this.dataset.id)" data-id="'+t.id+'">Preview</button>'+
            '<button class="tc-btn-cost sm" onclick="showBomBreakdown(this.dataset.id)" data-id="'+t.id+'">Cost</button>'+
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
      var cost=(b.items||[]).reduce(function(s,it){return s+effRate(it)*it.qty;},0);
      var bmg=(b.margin!==null&&b.margin!==undefined)?b.margin:BLD.margin;
      return '<div style="display:flex;align-items:center;gap:7px;padding:6px 9px;background:var(--s2);border-radius:var(--r);border:1.5px solid var(--bdr)">'+
        '<span style="width:20px;height:20px;border-radius:50%;background:var(--A);color:var(--s0);font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">'+(i+1)+'</span>'+
        '<input value="'+esc(b.name)+'" title="'+esc(b.name)+'" style="flex:1;border:none;background:transparent;font-weight:600;font-family:var(--ft);color:var(--t0);font-size:12px;color:var(--t0);outline:none;min-width:0;width:0;text-overflow:ellipsis;overflow:hidden" oninput="BLD.boms['+i+'].name=this.value;this.title=this.value">'+
        '<span style="font-size:11px;color:var(--t2);white-space:nowrap">'+(b.items||[]).length+' items</span>'+
        '<span style="font-size:11px;color:var(--t3)">×</span>'+
        '<input type="number" value="'+(b.qty||1)+'" min="1" style="width:34px;text-align:center;font-size:12px;padding:3px 4px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);background:var(--sf);color:var(--t0);font-family:var(--ft);border:1.5px solid var(--bdr);border-radius:var(--r)" title="Qty of boxes" onchange="setBomQty('+i+',+this.value)">'+
        '<input type="number" value="'+(b.margin!==null&&b.margin!==undefined?b.margin:'')+'" min="0" max="100" style="padding:3px 4px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);background:var(--sf);color:var(--t0);font-family:var(--ft)" placeholder="'+BLD.margin+'" style="width:48px;text-align:right;font-size:11.5px;padding:2px 5px;border:1.5px solid var(--bdr);border-radius:var(--r)" title="Margin %" onchange="setBomMargin('+i+',this.value)">'+
        '<span style="font-size:10px;color:var(--t3)">%</span>'+
        (BLD.boms.length>1?'<button onclick="removeBOM('+i+')" style="border:none;background:none;cursor:pointer;color:var(--R);font-size:13px;padding:0 3px">\u00d7</button>':'')+
      '</div>';
    }).join('')+
    '</div>'+
    '<div style="display:flex;gap:8px;margin-top:10px">'+
      '<button onclick="BLD.step=2;go(\'build\')" class="bA" style="flex:1">'+(BLD.boms.length>0?'Configure BOMs ':'+ Add Custom BOM ')+'</button>'+
      '<button onclick="addEmptyBOM()" class="bG sm">+ Empty</button>'+
    '</div>'+
  '</div>';

  return '<div id="bulk-action-bar" style="display:none;position:sticky;top:0;z-index:20;background:var(--A);color:#fff;padding:9px 16px;border-radius:var(--ui-r2);margin-bottom:12px;align-items:center;gap:10px;box-shadow:0 4px 16px rgba(200,112,10,.3)">'+
    '<span id="bulk-sel-count" style="font-size:13px;font-weight:600">0 selected</span>'+
    '<div style="flex:1"></div>'+
    '<button class="sm" style="background:rgba(255,255,255,.2);color:#fff;border:1px solid rgba(255,255,255,.4)" data-mode="bom_price" onclick="bulkGenerate(this.dataset.mode)">&#x1F4E4; BOM+Price</button>'+
    '<button class="sm" style="background:rgba(255,255,255,.2);color:#fff;border:1px solid rgba(255,255,255,.4)" data-mode="price_only" onclick="bulkGenerate(this.dataset.mode)">&#x1F4B0; Price Only</button>'+
    '<button class="sm" style="background:rgba(255,255,255,.15);color:#fff;border:1px solid rgba(255,255,255,.3)" onclick="_bulkClear()">&#x2715; Clear</button>'+
  '</div>'+
  '<div style="display:grid;grid-template-columns:1fr 300px;gap:16px;align-items:start">'+
    '<div>'+
      '<div class="sh mb3"><h3>Select Templates</h3><span class="tx-xs tx-m">Add one or more templates to this quote</span></div>'+
      tmplSBar+
      cardsHtml+
      '<div class="dv"></div>'+
      '<button onclick="addEmptyBOM();BLD.step=2;go(\'build\')" class="sm bG">Start with Empty BOM</button>'+
    '</div>'+
    '<div style="position:sticky;top:0">'+addedListHtml+
      '<div style="font-size:12px;color:var(--t2);line-height:1.6;padding:10px;background:var(--s2);border-radius:var(--r2)">'+
        '<b>Tip:</b> Add multiple box types, set per-BOM margin, then configure each in Step 2.'+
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
  entry.items=t.items.map(function(i){return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:null,mr:null,note:''};});
  BLD.boms.push(entry);
  BLD.activeBom=BLD.boms.length-1;
  BLD.step=1; // Stay on select template to allow adding more
  go('build');
  SND.play('add');toast('\u2713 '+t.n+' added \u2014 '+BLD.boms.length+' BOM(s)');
}

function s1Preview(tmplId){
  var t=gBom(tmplId);if(!t)return;
  var cost=t.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
  var rows=t.items.map(function(it,idx){
    var p=gPr(it.pid),b=gB(it.bid),r=gP(it.bid,it.pid)||0;
    return '<tr style="border-bottom:1px solid var(--bdr)">'+
      '<td style="padding:5px 8px;color:var(--t3);font-size:11px">'+(idx+1)+'</td>'+
      '<td style="padding:5px 8px;font-weight:600;font-size:12.5px">'+(p?esc(p.n):it.pid)+'</td>'+
      '<td style="padding:5px 8px;font-size:11px;color:var(--t2)">'+(p?esc(p.spec):'')+'</td>'+
      '<td style="padding:5px 8px;font-size:12px">'+(b?esc(b.n):it.bid)+'</td>'+
      '<td style="padding:5px 8px;text-align:center">'+it.qty+'</td>'+
      '<td style="padding:5px 8px;text-align:right;font-family:monospace'+(r===0?';color:var(--R)':'')+'">'+(r===0?'\u2014':'\u20b9'+fmt(r))+'</td>'+
      '<td style="padding:5px 8px;text-align:right;font-family:monospace;font-weight:600">\u20b9'+fmt(it.qty*r)+'</td>'+
    '</tr>';
  }).join('');
  openMo(esc(t.n)+' \u2014 Preview',
    '<div style="color:var(--t2);font-size:12px;margin-bottom:10px">'+esc(t.specs)+'</div>'+
    '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
    '<thead style="background:var(--s2)"><tr>'+
      '<th style="padding:5px 8px">#</th><th style="padding:5px 8px">Component</th>'+
      '<th style="padding:5px 8px">Spec</th><th style="padding:5px 8px">Brand</th>'+
      '<th style="padding:5px 8px;text-align:center">Qty</th>'+
      '<th style="padding:5px 8px;text-align:right">Rate</th>'+
      '<th style="padding:5px 8px;text-align:right">Total</th>'+
    '</tr></thead><tbody>'+rows+'</tbody>'+
    '<tfoot><tr style="background:var(--Alt)">'+
      '<td colspan="6" style="padding:7px 8px;text-align:right;font-weight:700;color:var(--Adk)">Total Landing</td>'+
      '<td style="padding:7px 8px;text-align:right;font-family:monospace;font-weight:700;color:var(--A)">\u20b9'+fmt(cost)+'</td>'+
    '</tr></tfoot></table></div>',
    null);
}
function s1Apply(){BLD.step=2;go('build');}

/* ═══════════════════════════════════════════════════════════
   STEP 2: BOM EDITOR (MULTI-BOM)
═══════════════════════════════════════════════════════════ */
function rStep2Multi(rows, miss, cost, sell, gstAmt, final, fr, oth){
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
  var bomMgn=(bom.margin!==null&&bom.margin!==undefined)?bom.margin:BLD.margin;

  var prodOptsStr='';
  var cats=[]; DB.products.forEach(function(p){if(cats.indexOf(p.cat)<0)cats.push(p.cat);});
  cats.forEach(function(c){
    prodOptsStr+='<optgroup label="'+c+'">';
    DB.products.filter(function(p){return p.cat===c;}).forEach(function(p){prodOptsStr+='<option value="'+p.id+'">'+esc(p.n)+'</option>';});
    prodOptsStr+='</optgroup>';
  });

  var rowsHtml=rows.map(function(r,i){
    var prod=gPr(r.pid), isC=(r.cr!==null&&r.cr!==undefined);
    var iMgn=(r.mr!==null&&r.mr!==undefined)?r.mr:bomMgn;
    var rowSell=r.rate*(1+iMgn/100)*r.qty;
    // Build brand opts with price-awareness
    var pricedB=ab.filter(function(b){return DB.prices[b.id+'_'+r.pid]!==undefined;});
    var otherB=ab.filter(function(b){return DB.prices[b.id+'_'+r.pid]===undefined;});
    var _dBid=(r.bid&&!ab.some(function(b){return b.id===r.bid;}))?r.bid:null;var _dBOpt='';if(_dBid){var _dBObj=gB(_dBid);_dBOpt='<optgroup label="Disabled"><option value="'+_dBid+'" selected style="color:var(--t3)">'+((_dBObj)?esc(_dBObj.n):_dBid)+'</option></optgroup>';}var brandOpts=(pricedB.length?'<optgroup label="\u2713 Has Price">'+pricedB.map(function(b){return '<option value="'+b.id+'"'+(r.bid===b.id?' selected':'')+'>'+esc(b.n)+' \u20b9'+fmt(DB.prices[b.id+'_'+r.pid])+'</option>';}).join('')+'</optgroup>':'')+
      (otherB.length?'<optgroup label="No Price">'+otherB.map(function(b){return '<option value="'+b.id+'"'+(r.bid===b.id?' selected':'')+' style="color:var(--t3)">'+esc(b.n)+'</option>';}).join('')+'</optgroup>':'');
    var prodOpts2=prodOptsStr.replace('value="'+r.pid+'"','value="'+r.pid+'" selected');
    return '<tr id="btr'+r.id+'">'+
      '<td style="color:var(--t3);font-size:11px;text-align:center">'+(i+1)+'</td>'+
      '<td><select style="min-width:155px;font-size:12.5px;font-weight:600" onchange="onProdNew(this,'+r.id+')">'+prodOpts2+'</select>'+
        '<div style="font-size:9.5px;color:var(--t3);padding:1px 4px">'+(prod?esc(prod.spec):'')+'</div></td>'+
      '<td><select id="bbr'+r.id+'" onchange="onBrandNew('+r.id+',this.value)" title="Brands with price set shown first">'+_dBOpt+brandOpts+'</select></td>'+
      '<td><input type="number" min="0" value="'+r.qty+'" style="width:52px;text-align:center" id="bqt'+r.id+'" onchange="onQtyNew('+r.id+',+this.value)"></td>'+
      '<td style="text-align:right"><div class="flex ic g1" style="justify-content:flex-end">'+
        '<input type="number" min="0" value="'+r.rate+'" id="brt'+r.id+'" class="'+(isC?'cr':'')+'" style="width:72px;text-align:right;font-size:12.5px" onchange="onRateNew('+r.id+',+this.value)">'+
        (isC?'<span class="rate-reset" onclick="resetRate('+r.id+')" title="Reset">&#x21BA;</span>':'')+
      '</div></td>'+
      
      '<td class="mono tx-r" id="bsell'+r.id+'" style="min-width:60px;text-align:right;font-size:12px;color:var(--T)">\u20b9'+fmt(rowSell)+'</td>'+
      '<td><input value="'+esc(r.note||'')+'" placeholder="Note" style="font-size:11.5px;min-width:70px" onchange="onNoteNew('+r.id+',this.value)"></td>'+
      '<td><button class="xs bR" onclick="delRowNew('+r.id+')">\u00d7</button></td>'+
    '</tr>';
  }).join('');

  var allSumHtml=BLD.boms.length>1?
    '<div class="card p4 mt3" style="background:var(--s2)">'+
      '<div class="lbl mb2">All BOMs Combined</div>'+
      '<table style="width:100%;font-size:12.5px;border-collapse:collapse">'+
        '<thead><tr style="border-bottom:2px solid var(--bdr)">'+
          '<th style="padding:4px 0;text-align:left;font-weight:700;color:var(--t2)">BOM</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Items</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Margin</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Cost</th>'+
          '<th style="padding:4px 0;text-align:right;font-weight:700;color:var(--t2)">Sell</th>'+
        '</tr></thead><tbody>'+
        all.bomSummaries.map(function(bs,i){
          var bmg=(bs.bom.margin!==null&&bs.bom.margin!==undefined)?bs.bom.margin:BLD.margin;
          var isAct=i===BLD.activeBom;
          return '<tr style="border-bottom:1px solid var(--bdr);'+(isAct?'background:var(--Alt)':'')+'" onclick="switchBOM('+i+')" style="cursor:pointer">'+
            '<td style="padding:4px 0;font-weight:'+(isAct?'700':'500')+';cursor:pointer">'+
            '\u25b6 '+esc(bs.bom.name)+' <button onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()" style="border:none;background:none;cursor:pointer;color:var(--B);font-size:10.5px;padding:1px 4px;font-family:inherit;font-weight:700">[\ud83d\udcca]</button>'+
            '</td>'+
            '<td style="padding:4px 0;text-align:right;color:var(--t2)">'+bs.bom.items.length+'</td>'+
            '<td style="padding:4px 0;text-align:right;color:var(--A)">'+bmg+'%</td>'+
            '<td style="padding:4px 0;text-align:right;font-family:monospace;color:var(--t2)">\u20b9'+fmt(bs.cost)+'</td>'+
            '<td style="padding:4px 0;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">\u20b9'+fmt(bs.sell)+'</td>'+
          '</tr>';
        }).join('')+
        '<tr style="border-top:2px solid var(--bdr)">'+
          '<td colspan="3" style="padding:5px 0;font-weight:700">Combined Total</td>'+
          '<td style="padding:5px 0;text-align:right;font-family:monospace;font-weight:700">\u20b9'+fmt(all.totalCost)+'</td>'+
          '<td style="padding:5px 0;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">\u20b9'+fmt(all.totalSell)+'</td>'+
        '</tr>'+
      '</tbody></table></div>':
    '';

  return '<div class="bld-grid-2col" style="display:grid;grid-template-columns:1fr 295px;gap:16px;align-items:start">'+
    '<div>'+
      '<div class="card p4 mb3">'+
        '<div class="lbl mb2">Quotation Details</div>'+
        '<div class="gr3 bld-hdr-grid" style="gap:8px;margin-bottom:8px">'+
          '<div><span class="lbl">Quote No.</span><input id="b-qno" value="'+esc(BLD.qno)+'" oninput="BLD.qno=this.value"></div>'+
          '<div><span class="lbl">Date</span><input type="date" id="b-dt" value="'+BLD.date+'" oninput="BLD.date=this.value"></div>'+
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
        '<div class="bom-toolbar">'+'<div class="bom-toolbar-left">'+'<input value="'+esc(bom.name)+'" style="border:none;background:transparent;font-weight:700;font-size:13px;color:var(--t0);outline:none;min-width:80px;max-width:160px" oninput="renameBOM(BLD.activeBom,this.value)">'+'<span class="tx-xs tx-m" style="white-space:nowrap">'+(bom.items||[]).length+' items</span>'+(miss?'<span class="tag tR">&#9888; '+miss+' missing</span>':((bom.items||[]).length?'<span class="tag tT">&#10003; Ready</span>':''))+'</div>'+'<div class="bom-toolbar-right">'+'<span class="lbl" style="margin:0;white-space:nowrap">QTY</span>'+'<div style="display:inline-flex;align-items:center;border:1.5px solid var(--bdr);border-radius:var(--r);overflow:hidden">'+'<button onclick="setBomQty(BLD.activeBom,Math.max(1,(activeBOM().qty||1)-1))" style="border:none;background:var(--s1);cursor:pointer;padding:2px 8px;font-size:14px;line-height:1;color:var(--t1);font-weight:700">&minus;</button>'+'<input type="number" value="'+(bom.qty||1)+'" min="1" style="width:36px;text-align:center;font-size:12.5px;font-weight:700;border:none;border-left:1.5px solid var(--bdr);border-right:1.5px solid var(--bdr);padding:2px 0" onchange="setBomQty(BLD.activeBom,+this.value)">'+'<button onclick="setBomQty(BLD.activeBom,(activeBOM().qty||1)+1)" style="border:none;background:var(--s1);cursor:pointer;padding:2px 8px;font-size:14px;line-height:1;color:var(--t1);font-weight:700">+</button>'+'</div>'+'<span class="lbl" style="margin:0;white-space:nowrap">&#8226; BOM MARGIN%</span>'+'<input type="number" value="'+(bom.margin!==null&&bom.margin!==undefined?bom.margin:'')+'" min="0" max="100" placeholder="'+BLD.margin+'" style="width:52px;text-align:center;font-size:12px;padding:3px 4px;border:1.5px solid var(--bdr);border-radius:var(--r);background:var(--s0)" onchange="setBomMargin(BLD.activeBom,this.value)">'+'<select id="bb-b" style="font-size:12px;max-width:120px;padding:3px 8px;border:1.5px solid var(--bdr);border-radius:var(--r);background:var(--s0)"><option value="">Batch Brand&hellip;</option>'+ab.map(function(b){return '<option value="'+b.id+'">'+esc(b.n)+'</option>';}).join('')+'</select>'+'<button class="sm" onclick="batchBrand()">Apply</button>'+'<button class="sm" onclick="addRowNew()">+ Row</button>'+'<button class="sm bR" onclick="clearBom()">Clear</button>'+'<button class="sm" onclick="saveBomAsTemplate()" title="Save as template">&#128190; Tmpl</button>'+'<button class="sm bB" onclick="showBomBreakdownForQuote(BLD.activeBom)" title="Cost breakdown">&#128202; Breakdown</button>'+'</div>'+'</div>'+((bom.items||[]).length>0?
          '<div style="overflow-x:auto"><table class="bom-t" id="bom-table">'+
            '<thead><tr>'+
              '<th style="width:22px">#</th><th style="min-width:155px">Product</th>'+
              '<th style="min-width:100px">Brand</th><th style="width:55px;text-align:center">Qty</th>'+
              '<th style="width:90px;text-align:right">Rate \u20b9</th>'+
              
              '<th style="width:85px;text-align:right">Sell \u20b9</th>'+
              '<th style="min-width:80px">Note</th><th style="width:28px"></th>'+
            '</tr></thead>'+
            '<tbody id="bom-tb">'+rowsHtml+'</tbody>'+
          '</table></div>'+
          '<button class="add-row-btn" onclick="addRowNew()">\uff0b Add Row</button>'
        :
          '<div class="empty" style="padding:24px">'+
            '<div class="empty-ico">\ud83d\udccb</div>'+
            '<div class="fw6">Empty BOM</div>'+
            '<div class="tx-sm mt2">Add rows manually or go back to Step 1 to load a template</div>'+
            '<button class="sm mt3" onclick="addRowNew()">+ Add Row</button>'+
          '</div>'
        )+
      '</div>'+
      allSumHtml+
    '</div>'+
    '<div class="sum">'+
      '<div class="fw7 tx-sm mb1">Summary'+(BLD.boms.length>1?' ('+BLD.boms.length+' BOMs)':'')+' </div>'+
      (BLD.boms.length>1?'<div style="font-size:11.5px;color:var(--B);padding:5px 8px;background:var(--Blt);border-radius:var(--r);margin-bottom:4px">'+BLD.boms.length+' BOMs combined</div>':'')+
      '<div class="sum-row"><span class="tx-m tx-sm">Total Landing</span><span class="sum-v" id="sc">\u20b9'+fmt(all.totalCost)+'</span></div>'+
      '<div class="sum-row tx-sm"><span class="tx-m">Total Selling</span><span class="sum-v tx-T fw6" id="ss">\u20b9'+fmt(all.totalSell)+'</span></div>'+
      '<div class="sum-row tx-sm"><span class="flex ic g2"><input type="checkbox" id="gst-c" '+(BLD.gst?'checked':'')+' onchange="BLD.gst=this.checked;updSumNew()"><label for="gst-c" style="cursor:pointer">GST 18%</label></span><span class="sum-v tx-xs" id="sg">\u20b9'+fmt(all.gstAmt)+'</span></div>'+
      '<div class="sum-total"><span class="fw7">FINAL</span><span class="sum-v" id="sf">\u20b9'+fmt(all.final)+'</span></div>'+
      '<div class="lbl mt3">Default Margin %</div>'+
      '<div class="mg-row"><input type="range" id="mg-rng" min="5" max="60" value="'+BLD.margin+'" oninput="BLD.margin=+this.value;var e=document.getElementById(\'mg-val\');if(e)e.textContent=this.value+\'%\';updSumNew()"><div class="mg-val" id="mg-val">'+BLD.margin+'%</div></div>'+
      rBreak(rows)+
    '<div style="display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button class="sm bG" onclick="BLD.step=1;go(\'build\')">← Back</button>'+
      '<div style="flex:1"></div>'+
      '<button class="sm bT" onclick="saveBomAsTemplate()"> Save Template</button>'+
      '<button class="bA sm" onclick="stepNextNew(2)">Pricing & Terms </button>'+
    '</div>'+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   onProd FIX: rebuild brand dropdown with price-aware options
═══════════════════════════════════════════════════════════ */
function onProd(sel, id) {
  var _bom=activeBOM(), it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  var pid=sel.value;
  it.pid=pid; it.cr=null;
  var bf=aB().filter(function(b){return DB.prices[b.id+'_'+pid]!==undefined;});
  if(bf.length) it.bid=bf[0].id;
  var bs=document.getElementById('bbr'+id);
  if(bs){
    var pricedB=aB().filter(function(b){return DB.prices[b.id+'_'+pid]!==undefined;});
    var otherB=aB().filter(function(b){return DB.prices[b.id+'_'+pid]===undefined;});
    bs.innerHTML=(pricedB.length?'<optgroup label="\u2713 Has Price">'+pricedB.map(function(b){return '<option value="'+b.id+'"'+(b.id===it.bid?' selected':'')+'>'+esc(b.n)+' \u20b9'+fmt(DB.prices[b.id+'_'+pid])+'</option>';}).join('')+'</optgroup>':'')+
      (otherB.length?'<optgroup label="No Price">'+otherB.map(function(b){return '<option value="'+b.id+'"'+(b.id===it.bid?' selected':'')+' style="color:var(--t3)">'+esc(b.n)+'</option>';}).join('')+'</optgroup>':'');
    bs.value=it.bid;
  }
  var rate=effRate(it),tot=rate*it.qty;
  var re=document.getElementById('brt'+id);if(re){re.value=rate;re.classList.remove('cr');}
  var te=document.getElementById('btot'+id);if(te)te.textContent='\u20b9'+fmt(tot);
  updSumNew();
}

/* ═══════════════════════════════════════════════════════════
   STEP 3: PRICING & TERMS (FIXED FOR MULTI-BOM)
═══════════════════════════════════════════════════════════ */
function rStep3(totalCost, totalSell, fr, oth, gstAmt, final) {
  var all = calcAllBoms();

  /* ── BOM combined table rows ── */
  var bomRows = all.bomSummaries.map(function(bs, i){
    var bom = bs.bom;
    var bmg = (bom.margin !== null && bom.margin !== undefined) ? bom.margin : BLD.margin;
    var isActive = i === BLD.activeBom;
    return '<tr style="border-bottom:1px solid var(--bdr);cursor:pointer;'+(isActive?'background:var(--Alt)':'')+'" onclick="switchBOM('+i+')">'+
      '<td style="padding:9px 12px;font-weight:700;font-size:13px;color:var(--o-text)">'+
        '<div style="display:flex;align-items:center;gap:8px">'+
        '\u25b6 '+esc(bom.name)+(isActive?'<span class="tag tA" style="font-size:9.5px">Active</span>':'')+
        '<button onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()" style="border:none;background:var(--Blt);color:var(--B);cursor:pointer;font-size:10.5px;padding:2px 7px;border-radius:10px;font-family:inherit;font-weight:700" title="Cost breakdown">\ud83d\udcca Breakdown</button>'+
        '</div>'+
      '</td>'+
      '<td style="padding:9px 12px;text-align:center;font-weight:600;color:var(--t2)">'+bom.items.length+'</td>'+
      '<td style="padding:8px 10px;text-align:center">'+
        '<div style="display:inline-flex;align-items:center;border:1.5px solid var(--bdr);border-radius:var(--r);overflow:hidden">'+
        '<button onclick="setBomQty('+i+',Math.max(1,(BLD.boms['+i+'].qty||1)-1));event.stopPropagation()" style="border:none;background:var(--s2);cursor:pointer;padding:3px 7px;font-size:13px;line-height:1;font-weight:700;color:var(--t1)">−</button>'+
        '<input type="number" id="s3-bom-qty-'+i+'" value="'+(bom.qty||1)+'" min="1" style="width:38px;text-align:center;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:4px 6px;background:var(--sf);font-family:var(--ft);font-size:13px;font-weight:700;border:none;border-left:1.5px solid var(--bdr);border-right:1.5px solid var(--bdr);padding:3px 0" onchange="setBomQty('+i+',+this.value);event.stopPropagation()" oninput="setBomQty('+i+',+this.value);event.stopPropagation()" onclick="event.stopPropagation()">'+
        '<button onclick="setBomQty('+i+',(BLD.boms['+i+'].qty||1)+1);event.stopPropagation()" style="border:none;background:var(--s2);cursor:pointer;padding:3px 7px;font-size:13px;line-height:1;font-weight:700;color:var(--t1)">+</button>'+
        '</div>'+
      '</td>'+
      '<td style="padding:9px 12px;text-align:center">'+
        '<div style="display:flex;align-items:center;justify-content:center;gap:4px">'+
          '<input type="number" value="'+bmg+'" min="0" max="100" '+
            'style="width:52px;text-align:center;border:1.5px solid var(--bd2);border-radius:var(--ui-r);padding:4px 6px;background:var(--sf);font-family:var(--ft);font-size:13px;font-weight:700;padding:4px 6px;'+
            'border:1.5px solid var(--A);border-radius:var(--r);background:var(--Alt);color:var(--Adk)" '+
            'title="BOM Margin %" '+
            'onchange="setBomMargin('+i+',this.value)" '+
            'onclick="event.stopPropagation()">'+
          '<span style="font-size:12px;font-weight:700;color:var(--A)">%</span>'+
        '</div>'+
      '</td>'+
      '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:13px;color:var(--t2)">\u20b9'+fmt(bs.cost)+'</td>'+
      '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:14px;font-weight:700;color:var(--T)" id="s3-bom-sell-'+i+'">\u20b9'+fmt(bs.sell)+'</td>'+
    '</tr>';
  }).join('');

  /* ── Charges rows ── */
  // Discount row
  var discAmt = (BLD.discount||0) > 0 ? Math.round((calcAllBoms()||{discAmt:0}).discAmt||0) : 0;
  var discRow = (BLD.discount||0) > 0 ?
    '<tr style="border-bottom:1px solid var(--bdr);background:var(--Rlt)">'+
      '<td style="padding:8px 14px;color:var(--R);font-weight:700">Discount ('+fmt(BLD.discount||0)+'%)</td>'+
      '<td colspan="2" style="padding:9px 12px;text-align:center;color:var(--o-text3)">&mdash;</td>'+
      '<td id="sd" style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--R);font-weight:700">-₹'+fmt(discAmt)+'</td>'+
      '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--R);font-weight:700">-₹'+fmt(discAmt)+'</td>'+
    '</tr>' : '';
  var discAmt=all.discAmt||0;
  var chargeRows = '';
  if ((BLD.freight||0) > 0) {
    chargeRows += '<tr style="border-bottom:1px solid var(--bdr);background:var(--s2)">'+
      '<td style="padding:8px 14px;color:var(--t2);font-style:italic">Freight Charges</td>'+
      '<td colspan="2" style="padding:9px 12px;text-align:center;color:var(--o-text3)">&mdash;</td>'+
      '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--t2)">\u20b9'+fmt(BLD.freight)+'</td>'+
      '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--t2)">\u20b9'+fmt(BLD.freight)+'</td>'+
    '</tr>';
  }
  if ((BLD.other||0) > 0) {
    chargeRows += '<tr style="border-bottom:1px solid var(--bdr);background:var(--s2)">'+
      '<td style="padding:8px 14px;color:var(--t2);font-style:italic">Other Charges</td>'+
      '<td colspan="2" style="padding:9px 12px;text-align:center;color:var(--o-text3)">&mdash;</td>'+
      '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--t2)">\u20b9'+fmt(BLD.other)+'</td>'+
      '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:var(--t2)">\u20b9'+fmt(BLD.other)+'</td>'+
    '</tr>';
  }

  return '<div class="bld-grid-2col s3-grid" style="display:grid;grid-template-columns:1fr 280px;gap:16px;align-items:start">'+

    /* ── LEFT COLUMN ── */
    '<div style="display:flex;flex-direction:column;gap:14px">'+

      /* ALL BOMS COMBINED table */
      '<div class="card" style="overflow:hidden;background:var(--Alt);border-color:var(--Amd)">'+
        '<div style="padding:11px 14px;font-size:10.5px;font-weight:800;color:var(--Adk);text-transform:uppercase;letter-spacing:.07em;border-bottom:1.5px solid var(--Amd)">All BOMs Combined</div>'+
        '<table style="width:100%;border-collapse:collapse">'+
          '<thead><tr style="background:var(--s2)">'+
            '<th style="padding:8px 14px;text-align:left;font-size:11px;font-weight:700;color:var(--t2)">BOM</th>'+
            '<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:65px">Items</th>'+
            '<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:70px">Qty</th>'+
            '<th style="padding:8px 12px;text-align:center;font-size:11px;font-weight:700;color:var(--t2);width:90px">Margin</th>'+
            '<th style="padding:8px 14px;text-align:right;font-size:11px;font-weight:700;color:var(--t2);width:90px">Unit Cost</th>'+
            '<th style="padding:8px 14px;text-align:right;font-size:11px;font-weight:700;color:var(--t2);width:105px">Total Sell</th>'+
          '</tr></thead>'+
          '<tbody id="s3-charge-rows">'+(discAmt>0?'<tr style="border-bottom:1px solid var(--bdr);background:var(--Rlt)"><td class="fw6" style="padding:8px 14px;color:var(--R)" colspan="4">Discount ('+fmt(BLD.discount||0)+'%)</td><td style="padding:8px 14px;text-align:right;font-family:monospace;font-weight:700;color:var(--R)">-₹'+fmt(discAmt)+'</td><td style="padding:8px 14px;text-align:right;font-family:monospace;font-weight:700;color:var(--R)">-₹'+fmt(discAmt)+'</td></tr>':'')+bomRows+chargeRows+'</tbody>'+
          '<tfoot><tr style="background:var(--s3);border-top:2px solid var(--Amd)">'+
            '<td colspan="4" style="padding:10px 14px;font-weight:800;font-size:13px;color:var(--Adk)">Combined Total</td>'+
            '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:13px;font-weight:700;color:var(--t0)" id="s3-cost">\u20b9'+fmt(all.totalCost)+'</td>'+
            '<td style="padding:9px 12px;text-align:right;font-family:var(--mn,monospace);font-size:15px;font-weight:800;color:var(--T)" id="s3-sell-total">\u20b9'+fmt(all.totalSell)+'</td>'+
          '</tr></tfoot>'+
        '</table>'+
      '</div>'+

      /* Charges & GST controls */
      '<div class="card" style="padding:0;overflow:hidden;margin-bottom:10px">'+
        '<div class="mo-section-hdr" style="padding:10px 16px 9px;border-bottom:1.5px solid var(--bd2)">'+
          '<span class="mo-section-ico">&#x1F4B0;</span>'+
          '<span class="mo-section-title">Charges &amp; Tax</span>'+
        '</div>'+
        '<div style="padding:12px 16px 14px">'+
          '<div class="gr2" style="gap:10px;margin-bottom:10px">'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Freight ₹</span>'+
              '<input type="number" id="s3-fr" class="finp" value="'+(BLD.freight||0)+'" min="0" onchange="BLD.freight=+this.value||0;updSumNew()" oninput="BLD.freight=+this.value||0;updSumNew()">'+
            '</div>'+
            '<div>'+
              '<span class="lbl" style="display:block;margin-bottom:4px">Other Charges ₹</span>'+
              '<input type="number" id="s3-oth" class="finp" value="'+(BLD.other||0)+'" min="0" onchange="BLD.other=+this.value||0;updSumNew()" oninput="BLD.other=+this.value||0;updSumNew()">'+
            '</div>'+
          '</div>'+
          '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">'+
            '<span class="lbl" style="min-width:90px">Discount %</span>'+
            '<input type="number" id="s3-discount" value="'+(BLD.discount||0)+'" min="0" max="100" step="0.5" style="width:80px;text-align:right;padding:6px 10px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);font-size:13px;font-family:var(--ft);background:var(--sf)" onchange="setDiscount(+this.value)" oninput="setDiscount(+this.value)">'+
            '<span style="color:var(--t2);font-size:12px">% off subtotal</span>'+
            '<span id="s3-disc" style="margin-left:auto;font-family:monospace;font-weight:700;color:var(--R)">—</span>'+
          '</div>'+
          '<div style="display:flex;align-items:center;gap:8px;padding:9px 12px;background:var(--Alt);border-radius:var(--ui-r2)">'+
            '<input type="checkbox" id="s3-gst" '+(BLD.gst?'checked':'')+' onchange="BLD.gst=this.checked;updSumNew()" style="accent-color:var(--A);width:16px;height:16px">'+
            '<label for="s3-gst" style="cursor:pointer;font-size:13px;font-weight:600">Include GST @ 18%</label>'+
            '<span class="mono" style="margin-left:auto;font-size:13px;font-weight:600;color:var(--A)" id="sg">₹'+fmt(all.gstAmt)+'</span>'+
          '</div>'+
        '</div>'+
      '</div>'+

      /* Customer & Terms */      /* Customer & Terms */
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
      '</div>'

    '</div>'+

    /* ── RIGHT: LIVE TOTAL PANEL ── */
    '<div style="position:sticky;top:0">'+
      '<div class="card p4" style="background:var(--s2)">'+
        '<div class="fw7 tx-sm mb3" style="font-size:13.5px">Quote Summary</div>'+

        /* Default margin */
        '<div style="margin-bottom:14px">'+
          '<div class="lbl mb2">Default Margin % (quote-level)</div>'+
          '<div class="flex ic g2">'+
            '<input type="range" id="mg-rng" min="0" max="80" value="'+BLD.margin+'" style="flex:1;accent-color:var(--A)" oninput="BLD.margin=Math.max(0,+this.value||0);var v=document.getElementById(\'mg-val\');if(v)v.textContent=this.value+\'%\';updSumNew()">'+
            '<div style="font-size:14px;font-weight:800;color:var(--A);min-width:40px;text-align:right" id="mg-val">'+BLD.margin+'%</div>'+
          '</div>'+
          '<div style="font-size:11px;color:var(--t3);margin-top:3px">Applies to BOMs with no margin override</div>'+
        '</div>'+

        '<div style="display:flex;flex-direction:column;gap:7px;padding:12px;background:var(--s0);border-radius:var(--r2);border:1.5px solid var(--bdr)">'+
          '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">Total Landing</span><span class="mono fw6" id="sc">\u20b9'+fmt(all.totalCost)+'</span></div>'+
          '<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">Blended Margin</span><span class="mono fw6 tx-A" id="s3-blended">\u20b9'+fmt(all.totalSell-all.totalCost)+'</span></div>'+
          '<div style="border-top:1px solid var(--bdr);padding-top:7px;display:flex;justify-content:space-between;font-size:13px"><span style="font-weight:600;color:var(--T)">Selling (ex-GST)</span><span class="mono fw7 tx-T" id="s3-sell" style="font-size:14px">\u20b9'+fmt(all.totalSell+(BLD.freight||0)+(BLD.other||0))+'</span></div>'+
          (all.gstAmt>0?'<div style="display:flex;justify-content:space-between;font-size:12.5px"><span style="color:var(--t2)">GST 18%</span><span class="mono" id="sg2">\u20b9'+fmt(all.gstAmt)+'</span></div>':'')+
        '</div>'+

        '<div style="margin-top:12px;padding:13px 14px;background:var(--A);border-radius:var(--r2);display:flex;justify-content:space-between;align-items:center">'+
          '<span style="color:var(--s0);font-weight:800;font-size:13px;letter-spacing:.04em">NET PAYABLE</span>'+
          '<span class="mono" style="color:var(--s0);font-size:20px;font-weight:900" id="sf">\u20b9'+fmt(all.final)+'</span>'+
        '</div>'+
    '<div style="display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button class="sm bG" onclick="BLD.step=2;go(\'build\')">← Configure BOM</button>'+
      '<div style="flex:1"></div>'+
      '<button class="bT sm" onclick="saveQuoteNew()"> Save Quote</button>'+
      '<button class="bA sm" onclick="stepNextNew(3)">Review </button>'+
    '</div>'+
  '</div>';
}


/* ═══════════════════════════════════════════════════════════
   STEP 4: REVIEW
═══════════════════════════════════════════════════════════ */
function rStep4Multi() {
  var all=calcAllBoms();
  var fr=all.fr,oth=all.oth,gstAmt=all.gstAmt;

  var bomTables=all.bomSummaries.map(function(bs,bi){
    if(!(bs.bom.items||[]).length)return '';
    var header=all.bomSummaries.length>1?
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;margin-top:'+(bi?'16px':'0')+'px">'+
        '<div style="font-size:13px;font-weight:700;color:var(--t0)">'+(bi+1)+'. '+esc(bs.bom.name)+'</div>'+
        '<div style="font-size:11.5px;font-family:monospace;color:var(--t2)">'+bs.bom.items.length+' items \u00b7 Cost \u20b9'+fmt(bs.cost)+' \u00b7 Sell <b style="color:var(--T)">\u20b9'+fmt(bs.sell)+'</b></div>'+
      '</div>':'';
    var rows=bs.rows.map(function(r,i){
      var p=gPr(r.pid),b=gB(r.bid);
      return '<tr style="border-bottom:1px solid var(--bdr)">'+
        '<td style="padding:5px 8px;color:var(--t3);font-size:11px">'+(i+1)+'</td>'+
        '<td style="padding:5px 8px"><div style="font-weight:600;font-size:13px">'+(p?esc(p.n):r.pid)+'</div>'+
          '<div style="font-size:10px;color:var(--t3)">'+(p?esc(p.spec):'')+'</div></td>'+
        '<td style="padding:5px 8px;color:var(--t2);font-size:12px">'+(b?esc(b.n):r.bid)+'</td>'+
        '<td style="padding:7px 10px;text-align:center;font-weight:600">'+r.qty+'</td>'+
        '<td style="padding:5px 8px;text-align:right;font-family:monospace">\u20b9'+fmt(r.rate)+'</td>'+
        '<td style="padding:5px 8px;text-align:right;font-family:monospace;font-weight:700;color:var(--T)">\u20b9'+fmt(r.rate*(1+r.itemMgn/100)*r.qty)+'</td>'+
      '</tr>';
    }).join('');
    return header+
      '<div style="border:1.5px solid var(--bdr);border-radius:var(--r2);overflow:hidden;margin-bottom:8px">'+
        '<table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
          '<thead style="background:var(--s2)"><tr>'+
            '<th style="padding:5px 8px;width:22px">#</th>'+
            '<th style="padding:5px 8px">Component</th>'+
            '<th style="padding:5px 8px;width:80px">Brand</th>'+
            '<th style="padding:5px 8px;width:40px;text-align:center">Qty</th>'+
            '<th style="padding:5px 8px;width:75px;text-align:right">Rate \u20b9</th>'+
            '<th style="padding:5px 8px;width:80px;text-align:right">Sell \u20b9</th>'+
          '</tr></thead>'+
          '<tbody>'+rows+'</tbody>'+
        '</table>'+
      '</div>';
  }).join('');

  return '<div class="card" style="overflow:hidden;margin-bottom:14px">'+
    '<div class="s4-header" style="background:var(--t0);padding:16px 22px;color:#fff">'+
      '<div class="flex ic jb">'+
        '<div><div style="font-size:20px;font-weight:800;color:var(--Amd)">\u2600 '+esc(CO.name)+'</div>'+
          '<div style="font-size:11px;color:rgba(255,255,255,.35);margin-top:2px">'+esc(CO.tagline)+' \u00b7 '+esc(CO.address.split(',')[0])+'</div></div>'+
        '<div style="text-align:right">'+
          '<div style="font-size:15px;font-weight:700;letter-spacing:.08em">QUOTATION</div>'+
          '<div class="mono" style="color:var(--Amd);font-size:13px;margin-top:3px">'+esc(BLD.qno)+'</div>'+
          '<div style="font-size:11px;color:rgba(255,255,255,.4);margin-top:2px">'+BLD.date+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="flex g4 mt3 fw">'+
        [['Customer',BLD.customer],['Project',BLD.project],['Product',BLD.title],['Validity',BLD.validity]].map(function(kv){
          return '<div><div style="font-size:9.5px;color:rgba(255,255,255,.35);font-weight:700;text-transform:uppercase;letter-spacing:.05em">'+kv[0]+'</div><div style="font-size:13px;font-weight:600">'+esc(kv[1]||'\u2014')+'</div></div>';
        }).join('')+
      '</div>'+
    '</div>'+
    '<div style="padding:14px 22px">'+bomTables+'</div>'+
    '<div style="padding:0 22px 14px">'+
      '<table style="width:100%;font-size:13px">'+
        (fr?'<tr><td style="padding:3px 0;color:var(--t2)">Freight</td><td class="mono tx-r">\u20b9'+fmt(fr)+'</td></tr>':'')+
        (oth?'<tr><td style="padding:3px 0;color:var(--t2)">Other</td><td class="mono tx-r">\u20b9'+fmt(oth)+'</td></tr>':'')+
        (all.disc>0?'<tr style="background:var(--Rlt)"><td style="padding:3px 0;color:var(--R);font-weight:700">Discount ('+all.disc+'%)</td><td class="mono tx-r" style="color:var(--R)">-\u20b9'+fmt(all.discAmt||0)+'</td></tr>':'')+
        (BLD.gst?'<tr><td style="padding:3px 0;color:var(--t2)">GST 18%</td><td class="mono tx-r">\u20b9'+fmt(gstAmt)+'</td></tr>':'')+
        '<tr style="background:var(--Alt)"><td style="padding:5px 8px;font-weight:700;font-size:14px;color:var(--Adk)">NET PAYABLE</td><td class="mono fw7" style="padding:5px 8px;text-align:right;font-size:17px;color:var(--A)">\u20b9'+fmt(all.final)+'</td></tr>'+
      '</table>'+
      '<div style="font-size:11.5px;color:var(--t2);margin-top:8px;line-height:1.7">'+
        '<b>Payment:</b> '+esc(BLD.terms)+' \u00a0|\u00a0 <b>Delivery:</b> '+esc(BLD.delivery)+' \u00a0|\u00a0 <b>Validity:</b> '+esc(BLD.validity)+
      '</div>'+
    '</div>'+
    '<div style="display:flex;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid var(--bdr)">'+
      '<button class="sm bG" onclick="BLD.step=3;go(\'build\')">\u2190 Pricing \u0026 Terms</button>'+
      '<div style="flex:1"></div>'+
      '<button class="bA sm" onclick="saveQuoteNew()"> Save</button>'+
      '<button class="sm no-print" onclick="printWithBOMSelector()"> Print Quotation</button>'+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   UPDATED rBuild (FIX DISPATCH)
═══════════════════════════════════════════════════════════ */
function rBuildNew() {
  var s=BLD.step||1;
  var all=calcAllBoms();
  var rows=(all.bomSummaries&&all.bomSummaries.length)?all.bomSummaries.flatMap(function(bs){return bs.rows||[];}):(calcBld().rows||[]);
  var cost=all.totalCost||0, sell=all.totalSell||0, fr=all.fr||0, oth=all.oth||0, gstAmt=all.gstAmt||0, final=all.final||0;
  var miss=rows.filter(function(r){return r.rate===0;}).length;
  var STEPS=['Select Template','Configure BOM','Pricing & Terms','Review'];
  return '<div class="wiz"><div class="wiz-hdr"><div class="wiz-ttl">\u2699 Estimate Wizard \u2014 '+STEPS[s-1]+'</div></div>'+
    '<div class="wiz-steps">'+
      STEPS.map(function(txt,i){return '<div class="ws'+(s===i+1?' active':s>i+1?' done':'')+'" onclick="stepNav('+(i+1)+')"><div class="ws-num">'+(s>i+1?'\u2713':i+1)+'</div><div class="ws-txt">'+txt+'</div></div>'+(i<3?'<div class="ws-sep"></div>':'');}).join('')+
    '</div></div>'+
    '<div style="height:3px;background:var(--s3);overflow:hidden"><div style="height:100%;background:linear-gradient(90deg,var(--A),var(--Amd));width:'+Math.round(s/4*100)+'%;transition:width .4s ease"></div></div>'+
    '<div id="wiz-body">'+
      (s===1?rStep1():s===2?rStep2Multi(rows,miss,cost,sell,gstAmt,final,fr,oth):s===3?rStep3(all.totalCost,all.totalSell,all.fr,all.oth,all.gstAmt,all.final):rStep4Multi())+
    '</div>';
}

/* ═══════════════════════════════════════════════════════════
   stepNext FIX
═══════════════════════════════════════════════════════════ */
function stepNextNew(s) {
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

function refreshPerBomPrices() {
  var all = calcAllBoms()||{bomSummaries:[],totalCost:0,totalSell:0,fr:0,oth:0,gstAmt:0,discAmt:0,final:0};
  var q = function(id){ return document.getElementById(id); };

  // Per-BOM rows in Step 3
  all.bomSummaries.forEach(function(bs,i){
    var sell  = document.getElementById('s3-bom-sell-'+i);
    if(sell)  sell.textContent  = '₹'+fmt(bs.sell);
    var ucost = document.getElementById('s3-bom-ucost-'+i);
    if(ucost) ucost.textContent = '₹'+fmt(bs.unitCost||bs.cost);
  });

  // Step 3 table footer
  if(q('s3-cost'))       q('s3-cost').textContent       = '₹'+fmt(all.totalCost);
  if(q('s3-sell-total')) q('s3-sell-total').textContent = '₹'+fmt(all.totalSell);

  // Step 3 summary row
  if(q('s3-sell'))    q('s3-sell').textContent    = '₹'+fmt(all.totalSell+(BLD.freight||0)+(BLD.other||0));
  if(q('s3-blended')) q('s3-blended').textContent = '₹'+fmt(all.totalSell-all.totalCost);

  // Step 3 GST, discount, net payable
  if(q('sg2'))     q('sg2').textContent     = '₹'+fmt(all.gstAmt);
  if(q('sd'))      q('sd').textContent      = all.discAmt>0 ? '- ₹'+fmt(all.discAmt) : '';
  if(q('s3-disc')) q('s3-disc').textContent = all.discAmt>0 ? '-₹'+fmt(all.discAmt) : '—';
  if(q('sf'))      q('sf').textContent      = '₹'+fmt(all.final);

  // Step 2 sidebar
  if(q('sc')) q('sc').textContent = '₹'+fmt(all.totalCost);
  if(q('ss')) q('ss').textContent = '₹'+fmt(all.totalSell);
  if(q('sg')) q('sg').textContent = '₹'+fmt(all.gstAmt);
}


function _updateS3ChargeRows(){var el=document.getElementById('s3-charge-rows');if(!el)return;var rows='';if((BLD.freight||0)>0)rows+='<tr><td colspan="3">Freight Charges</td><td class="mono tx-r">'+'\u20b9'+fmt(BLD.freight)+'</td></tr>';if((BLD.other||0)>0)rows+='<tr><td colspan="3">Other Charges</td><td class="mono tx-r">'+'\u20b9'+fmt(BLD.other)+'</td></tr>';el.innerHTML=rows;}
function updSumNew() {
  var all = calcAllBoms();
  var q = function(id){ return document.getElementById(id); };

  // Step 2 sidebar
  if(q('sc')) q('sc').textContent = '₹'+fmt(all.totalCost);
  if(q('ss')) q('ss').textContent = '₹'+fmt(all.totalSell);
  if(q('sg')) q('sg').textContent = '₹'+fmt(all.gstAmt);
  if(q('sf')) q('sf').textContent = '₹'+fmt(all.final);

  // Step 3 discount / GST sidebar
  if(q('sd'))      q('sd').textContent      = all.discAmt>0 ? '- ₹'+fmt(all.discAmt) : '';
  if(q('s3-disc')) q('s3-disc').textContent = all.discAmt>0 ? '-₹'+fmt(all.discAmt) : '—';
  if(q('sg2'))     q('sg2').textContent     = '₹'+fmt(all.gstAmt);

  // Step 3 table footer
  if(q('s3-cost'))       q('s3-cost').textContent       = '₹'+fmt(all.totalCost);
  if(q('s3-sell-total')) q('s3-sell-total').textContent = '₹'+fmt(all.totalSell);

  // Step 3 summary row
  if(q('s3-sell'))    q('s3-sell').textContent    = '₹'+fmt(all.totalSell+(BLD.freight||0)+(BLD.other||0));
  if(q('s3-blended')) q('s3-blended').textContent = '₹'+fmt(all.totalSell-all.totalCost);

  // Margin controls
  if(q('mg-val')) q('mg-val').textContent = BLD.margin+'%';
  if(q('mg-rng')) q('mg-rng').value       = BLD.margin;

  // Per-BOM sell prices (Step 3)
  all.bomSummaries.forEach(function(bs,i){
    var el = document.getElementById('s3-bom-sell-'+i);
    if(el) el.textContent = '₹'+fmt(bs.sell);
  });

  _updateS3ChargeRows();
  // Per-item sell column (Step 2)
  var bom = activeBOM();
  var bomMgn = (bom.margin!==null&&bom.margin!==undefined) ? bom.margin : BLD.margin;
  (bom.items||[]).forEach(function(it){
    var el = document.getElementById('bsell'+it.id);
    if(el){
      var r = effRate(it);
      var mg = (it.mr!==null&&it.mr!==undefined) ? it.mr : bomMgn;
      el.textContent = '₹'+fmt(r*(1+mg/100)*it.qty);
    }
  });
}

/* ═══════════════════════════════════════════════════════════
   onQty / onBrand / onNote FIXES (use activeBOM)
═══════════════════════════════════════════════════════════ */
function onQtyNew(id,val){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  bldSnapDebounced('Set qty');
  it.qty=Math.max(1,Math.round(+val)||1);var rate=effRate(it),tot=rate*it.qty;
  var te=document.getElementById('btot'+id);if(te)te.textContent='\u20b9'+fmt(tot);
  var bMgn=(_bom.margin!==null&&_bom.margin!==undefined)?_bom.margin:BLD.margin;
  var mg=(it.mr!==null&&it.mr!==undefined)?it.mr:bMgn;
  var se=document.getElementById('bsell'+id);if(se)se.textContent='\u20b9'+fmt(rate*(1+mg/100)*it.qty);
  updSumNew();
  autoSaveSchedule();
}
function onBrandNew(id,bid){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  bldSnap('Set brand');
  it.bid=bid;it.cr=null;var _np=gP(bid,it.pid);if(!_np||+_np===0){var _bo=gB(bid),_po=gPr(it.pid);toast('\u26a0 No price: '+(_bo?_bo.n:bid)+' x '+(_po?_po.n:it.pid));}var rate=gP(bid,it.pid),tot=rate*it.qty;
  var re=document.getElementById('brt'+id);if(re){re.value=rate;re.classList.remove('cr');}
  var te=document.getElementById('btot'+id);if(te)te.textContent='\u20b9'+fmt(tot);
  var bMgn=(_bom.margin!==null&&_bom.margin!==undefined)?_bom.margin:BLD.margin;
  var mg=(it.mr!==null&&it.mr!==undefined)?it.mr:bMgn;
  var se=document.getElementById('bsell'+id);if(se)se.textContent='\u20b9'+fmt(rate*(1+mg/100)*it.qty);
  updSumNew();
  autoSaveSchedule();
}
function onNoteNew(id,val){var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(it)it.note=val;}
function addRowNew(){bldSnap('Add row');var _b=activeBOM();if(!_b.items)_b.items=[];_b.items.push({id:uid(),pid:'misc',bid:'branded',qty:1,cr:null,mr:null,note:''});go('build');}
function delRowNew(id){bldSnap('Delete row');var _b=activeBOM();_b.items=(_b.items||[]).filter(function(i){return i.id!==id;});go('build');}
function clearBomNew(){var _b=activeBOM();if(!(_b.items||[]).length||confirm('Clear all rows?')){_b.items=[];go('build');}}
function batchBrandNew(){var sel=document.getElementById('bb-b');if(!sel||!sel.value){toast('\u26a0 Select a brand');return;}bldSnap('Batch brand');activeBOM().items.forEach(function(i){i.bid=sel.value;i.cr=null;});go('build');}
function loadTmplNew(id){var t=gBom(id);if(!t)return;bldSnap('Load template');var _b=activeBOM();_b.tmplId=id;_b.name=t.n;_b.items=t.items.map(function(i){return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:null,mr:null,note:''};});log('Loaded: '+t.n);}
function onRateNew(id,val){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  val = Math.max(0, +val || 0);  // clamp: no negative rates
  bldSnapDebounced('Set rate');
  it.cr=val;var tot=val*it.qty;
  var re=document.getElementById('brt'+id);if(re)re.classList.add('cr');
  var te=document.getElementById('btot'+id);if(te)te.textContent='\u20b9'+fmt(tot);
  var bMgn=(_bom.margin!==null&&_bom.margin!==undefined)?_bom.margin:BLD.margin;
  var mg=(it.mr!==null&&it.mr!==undefined)?it.mr:bMgn;
  var se=document.getElementById('bsell'+id);if(se)se.textContent='\u20b9'+fmt(val*(1+mg/100)*it.qty);
  updSumNew();
}
function resetRateNew(id){var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;it.cr=null;var rate=effRate(it),tot=rate*it.qty;var re=document.getElementById('brt'+id);if(re){re.value=rate;re.classList.remove('cr');}var te=document.getElementById('btot'+id);if(te)te.textContent='\u20b9'+fmt(tot);updSumNew();}

/* ═══════════════════════════════════════════════════════════
   newQuote OVERRIDE
═══════════════════════════════════════════════════════════ */
function newQuoteNew(){
  undoReset();
  BLD={
    step:1, qno:autoQno(), date:today(), title:'New Estimate',
    customer:'', project:'', site:'',
    boms:[], activeBom:0,
    margin: CO.marginDefault||20, freight:0, other:0, gst:false, discount:0,
    terms:CO.termsDefault||'70% Advance + 30% Before Dispatch',
    delivery:CO.deliveryDefault||'7-8 Working Days',
    validity:CO.validityDefault||'30 Days',
  };
  go('build');
}

/* ═══════════════════════════════════════════════════════════
   editQ OVERRIDE
═══════════════════════════════════════════════════════════ */
function editQNew(id){
  undoReset();
  var q=DB.quotes.find(function(q){return q.id===id;});if(!q)return;
  var boms=q.boms&&q.boms.length?JSON.parse(JSON.stringify(q.boms)):[Object.assign(newBomEntry(q.title),{items:JSON.parse(JSON.stringify(q.items||[])),margin:q.margin||20})];
  boms.forEach(function(b){ if(!b.qty||isNaN(+b.qty)||+b.qty<1)b.qty=1; if(!b.items)b.items=[]; });
  BLD={step:2,qno:q.qno,date:q.date,title:q.title,
    customer:q.customer||'',project:q.project||'',site:q.site||'',
    boms:boms,activeBom:0,margin:q.margin||20,freight:q.freight||0,other:q.other||0,gst:q.gst||false,discount:q.discount||0,
    terms:q.terms||CO.termsDefault,delivery:q.delivery||CO.deliveryDefault,validity:q.validity||CO.validityDefault,
    _origId:q.id};
  go('build');
}

/* ═══════════════════════════════════════════════════════════
   saveQuote OVERRIDE
═══════════════════════════════════════════════════════════ */
function saveQuoteNew(){
  if(!BLD.boms.some(function(b){return (b.items||[]).length>0;})){toast(' BOM is empty — add at least one item');return;}
  if(!BLD.customer||!BLD.customer.trim()){
    toast('ℹ Tip: add customer name before sharing', 3000);
  }
  var all=calcAllBoms();
  var q={
    id:uid(),qno:BLD.qno,title:BLD.title,customer:BLD.customer,
    project:BLD.project,site:BLD.site||'',date:BLD.date,
    boms:JSON.parse(JSON.stringify(BLD.boms)),
    items:JSON.parse(JSON.stringify((BLD.boms[0]&&BLD.boms[0].items)||[])),
    margin:BLD.margin,freight:all.fr,other:all.oth,gst:BLD.gst,discount:BLD.discount||0,
    terms:BLD.terms,delivery:BLD.delivery,validity:BLD.validity,
    cost:all.totalCost,sell:all.totalSell+all.fr+all.oth,discAmt:all.discAmt||0,final:all.final,
    note:CO.noteDefault||'', status:'draft', savedAt:new Date().toISOString(),
  };
  var ei = -1;
  if (BLD._origId) ei = DB.quotes.findIndex(function(x){return x.id===BLD._origId;});
  if (ei<0) ei = DB.quotes.findIndex(function(x){return x.qno===q.qno;});
  if (ei>=0) { var origId=DB.quotes[ei].id; var origSt=DB.quotes[ei].status||'draft'; DB.quotes[ei]=Object.assign({},q,{id:origId,status:origSt}); }
  else DB.quotes.unshift(q);
  var _qc=document.getElementById('qcnt');if(_qc)_qc.textContent=DB.quotes.length;
  var _li = DB.invoices.find(function(i){return String(i.qid)===String(q.id)||String(i.qid)===String(BLD._origId||'');});
  if (_li && _li.status!=='paid') { _li.amount=q.final; log('Invoice '+_li.no+' synced \u20b9'+fmt(q.final)); }
  try {
    persistDB();
    autoSaveClear();
    log('Quote saved: '+q.qno+' \u2014 \u20b9'+fmt(q.final));
    SND.play('save');
    toast('\u2713 '+q.qno+' saved \u2014 \u20b9'+fmt(q.final||0));
    go('quotes');
  } catch(e) {
    console.error('saveQuoteNew failed:', e);
    toast('\u26a0 Save failed: '+e.message, 5000, 'error');
  }
}

/* ═══════════════════════════════════════════════════════════
   PROFESSIONAL PRINT
═══════════════════════════════════════════════════════════ */
function buildCoHeader(){
  var logoHtml=CO.logoData?'<img src="'+CO.logoData+'" style="max-height:60px;max-width:140px;object-fit:contain" alt="'+esc(CO.name||'Company Logo')+'">':'';
  var nameHtml='<div style="font-size:22px;font-weight:900;color:#c8700a;letter-spacing:-.02em;line-height:1">'+esc(CO.name)+'</div>'+
    '<div style="font-size:11px;color:#8a7a60;margin-top:3px;line-height:1.5">'+esc(CO.tagline)+'<br>'+esc(CO.address)+'<br>'+esc(CO.phone)+(CO.gstin?' &nbsp;\u00b7&nbsp; GSTIN: '+esc(CO.gstin):'')+' &nbsp;\u00b7&nbsp; '+esc(CO.website)+'</div>';
  var pos=CO.logoPos;
  if(pos==='center')return '<div style="text-align:center;border-bottom:3px solid #c8700a;padding-bottom:16px;margin-bottom:20px">'+(logoHtml?'<div style="margin-bottom:8px">'+logoHtml+'</div>':'')+nameHtml+'</div>';
  if(pos==='right')return '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c8700a;padding-bottom:16px;margin-bottom:20px">'+nameHtml+logoHtml+'</div>';
  return '<div style="display:flex;align-items:flex-start;gap:14px;border-bottom:3px solid #c8700a;padding-bottom:16px;margin-bottom:20px">'+(logoHtml?'<div style="flex-shrink:0">'+logoHtml+'</div>':'')+nameHtml+'</div>';
}

/* BOM Print Selector */
function printWithBOMSelector() {
  var all   = calcAllBoms();
  var bsums = all.bomSummaries || [];
  var n     = bsums.length;
  if (n === 0) { toast('\u26a0 No BOM data to print'); return; }

  // Build BOM checklist rows
  var bomRows = bsums.map(function(bs, i) {
    var qtyTxt  = bs.bomQty > 1 ? ' \xd7' + bs.bomQty : '';
    var sellTxt = '\u20b9' + fmt(bs.unitSell || bs.sell);
    return '<label style="display:flex;align-items:center;gap:10px;padding:10px 14px;' +
      'background:var(--s1);border:1.5px solid var(--bdr);border-radius:8px;cursor:pointer;transition:.12s"' +
      ' onmouseover="this.style.background=\'var(--Alt)\';this.style.borderColor=\'var(--A)\'"' +
      ' onmouseout="this.style.background=\'var(--s1)\';this.style.borderColor=\'var(--bdr)\'">' +
      '<input type="checkbox" id="psel-' + i + '" checked' +
      ' style="width:15px;height:15px;accent-color:var(--A);cursor:pointer;flex-shrink:0">' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-weight:700;font-size:13px;color:var(--t0)">' +
          esc(bs.bom.name) + qtyTxt + '</div>' +
        '<div style="font-size:11.5px;color:var(--t2);margin-top:1px">' +
          bs.rows.length + ' components' +
          (bs.bom.specs ? ' \xb7 ' + esc(bs.bom.specs) : '') +
        '</div>' +
      '</div>' +
      '<span style="font-family:monospace;font-weight:800;font-size:13px;color:var(--T);flex-shrink:0">' +
        sellTxt + '</span>' +
    '</label>';
  }).join('');

  var body =
    // ── Section 1: Which BOMs ──
    '<div style="margin-bottom:18px">' +
      '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;' +
        'color:var(--t3);margin-bottom:8px">Step 1 — Select BOM Templates to Include</div>' +
      '<div style="display:flex;flex-direction:column;gap:7px">' + bomRows + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
        '<button class="sm bG" onclick="pSelAll(true)">✓ All</button>' +
        '<button class="sm bG" onclick="pSelAll(false)">None</button>' +
      '</div>' +
    '</div>' +
    // ── Divider ──
    '<div style="height:1px;background:var(--bdr);margin-bottom:16px"></div>' +
    // ── Section 2: BOM Detail or Summary only ──
    '<div>' +
      '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.07em;' +
        'color:var(--t3);margin-bottom:10px">Step 2 — Print Content</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px">' +

        '<label style="display:flex;align-items:flex-start;gap:12px;padding:13px 14px;' +
          'background:var(--Alt);border:2px solid var(--A);border-radius:9px;cursor:pointer">' +
          '<input type="radio" name="pmode" value="summary" checked' +
          ' style="width:16px;height:16px;accent-color:var(--A);margin-top:1px;flex-shrink:0">' +
          '<div>' +
            '<div style="font-weight:800;font-size:13px;color:var(--t0)">' +
              'Summary Only (Recommended)' +
            '</div>' +
            '<div style="font-size:12px;color:var(--t2);margin-top:3px;line-height:1.5">' +
              'Print proforma invoice with BOM name, qty, unit rate and total amount.' +
              '<br><span style="color:var(--T);font-weight:600">Best for customers \u2014 clean, professional.</span>' +
            '</div>' +
          '</div>' +
        '</label>' +

        '<label style="display:flex;align-items:flex-start;gap:12px;padding:13px 14px;' +
          'background:var(--s1);border:1.5px solid var(--bdr);border-radius:9px;cursor:pointer"' +
          '>' +
          '<input type="radio" name="pmode" value="detail"' +
          ' style="width:16px;height:16px;accent-color:var(--A);margin-top:1px;flex-shrink:0">' +
          '<div>' +
            '<div style="font-weight:800;font-size:13px;color:var(--t0)">' +
              'Summary + BOM Component Detail' +
            '</div>' +
            '<div style="font-size:12px;color:var(--t2);margin-top:3px;line-height:1.5">' +
              'Also print a full component-level breakdown: product, brand, qty, rate for each BOM.' +
              '<br><span style="color:var(--A);font-weight:600">For internal use or technical review.</span>' +
            '</div>' +
          '</div>' +
        '</label>' +

      '</div>' +
    '</div>';

  openMo('\ud83d\uddbc Print Quotation Options', body, null);

  setTimeout(function() {
    var mb = document.querySelector('.mo-bx');
    if (mb) mb.style.maxWidth = '520px';
    var mf = document.getElementById('mo-f');
    if (mf) mf.innerHTML =
      '<button class="sm" onclick="closeMo()">Cancel</button>' +
      '<button class="bA" style="gap:7px" id="mo-print-btn" data-n="' + n + '" onclick="_doPrint(+this.dataset.n)">' +
        ' Print / Save PDF' +
      '</button>';

    // Radio label highlight sync
    var radios = document.querySelectorAll('[name="pmode"]');
    radios.forEach(function(r) {
      r.addEventListener('change', function() {
        radios.forEach(function(r2) {
          r2.closest('label').style.borderColor = r2.checked ? 'var(--A)' : 'var(--bdr)';
          r2.closest('label').style.background   = r2.checked ? 'var(--Alt)' : 'var(--s1)';
        });
      });
    });
    // Set initial state for pre-checked "summary"
    var summaryRadio = document.querySelector('[name="pmode"][value="summary"]');
    if (summaryRadio) {
      summaryRadio.closest('label').style.background = 'var(--Alt)';
    }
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
  var mode   = modeEl ? modeEl.value : 'summary';
  var detail = (mode === 'detail');
  // Now close and print
  closeMo();
  setTimeout(function() { printQuoteNew(sel, detail); }, 60);
}
function setBOMPrintAll(state) {
  var i = 0, cb;
  while ((cb = document.getElementById('bom-sel-' + i))) { cb.checked = state; i++; }
}

function printQuoteNew(selectedIndices, includeBOMDetail){
  var all   = calcAllBoms();
  var bsums = all.bomSummaries;
  if (!bsums || !bsums.length) { toast('\u26a0 No BOM data to print'); return; }
  if (selectedIndices && selectedIndices.length)
    bsums = bsums.filter(function(_,i){ return selectedIndices.indexOf(i) >= 0; });
  if (!bsums.length) { toast('\u26a0 No BOMs selected'); return; }

  var totalSell = bsums.reduce(function(s,bs){ return s + (bs.sell||0); }, 0);
  var fr = all.fr || 0, oth = all.oth || 0;
  var subTotal  = totalSell + fr + oth;
  var disc      = Math.min(Math.max(+(BLD.discount||0),0),100);
  var discAmt   = disc > 0 ? Math.round(subTotal * disc / 100) : 0;
  var taxBase   = subTotal - discAmt;
  var gstAmt    = BLD.gst ? Math.round(taxBase * 0.18) : 0;
  var netPay    = taxBase + gstAmt;

  /* ── Column count: no-GST = 6, with-GST = 7 ──
     Headers: # | Description | Qty | Unit Rate | Amount | [GST] | Net Amount
     Without GST: Net Amount col spans normally (1 col), no colspan=2 needed
     With GST: 7 cols, summary block uses colspan=6 for label col
  ─────────────────────────────────────────────── */
  var hasgst    = !!BLD.gst;
  var totalCols = hasgst ? 7 : 6;  /* # + Desc + Qty + UnitRate + Amount + [GST] + Net */

  /* ── SECTION B: BOM rows ── */
  var secBRows = '';
  var sNo = 0;
  bsums.forEach(function(bs, bi){
    if (!bs.sell && !(bs.bom.items||[]).length) return;
    sNo++;
    var unitRate = bs.unitSell || (bs.sell && bs.bomQty ? bs.sell / bs.bomQty : bs.sell) || 0;
    var bomSell  = bs.sell || 0;
    var bomGst   = hasgst ? Math.round(bomSell * 0.18) : 0;
    var bomNet   = bomSell + bomGst;
    var boxQty   = (bs.bomQty && bs.bomQty > 0) ? bs.bomQty : 1;

    secBRows +=
      '<tr style="border-bottom:1px solid #ede8e0">' +
        '<td style="padding:10px 12px;color:#888;font-size:11px;text-align:center;border-right:1px solid #e8e0d8;width:38px;vertical-align:middle">' + sNo + '</td>' +
        '<td style="padding:10px 14px;border-right:1px solid #e8e0d8;line-height:1.45">' +
          '<div style="font-weight:700;font-size:13.5px;color:#1c1810">' + esc(bs.bom.name) + '</div>' +
          (bs.bom.specs ? '<div style="font-size:11px;color:#9a8a78;margin-top:2px">' + esc(bs.bom.specs) + '</div>' : '') +
          '<div style="font-size:11px;color:#bbb;margin-top:3px">' + bs.rows.length + ' components</div>' +
        '</td>' +
        '<td style="padding:10px 14px;text-align:center;font-weight:600;font-size:13px;color:#1c1810;border-right:1px solid #e8e0d8;width:52px">' + boxQty + '</td>' +
        '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:13px;color:#3e3a30;border-right:1px solid #e8e0d8;width:100px">\u20b9' + fmt(unitRate) + '</td>' +
        '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:13px;color:#3e3a30;border-right:1px solid #e8e0d8;width:110px">\u20b9' + fmt(bomSell) + '</td>' +
        (hasgst
          ? '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:12.5px;color:#7a6a5a;border-right:1px solid #e8e0d8;width:100px">\u20b9' + fmt(bomGst) + '</td>' +
            '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:13.5px;font-weight:700;color:#1c1810;width:120px">\u20b9' + fmt(bomNet) + '</td>'
          : '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:13.5px;font-weight:700;color:#1c1810;width:120px">\u20b9' + fmt(bomSell) + '</td>'
        ) +
      '</tr>';
  });

  /* ── Freight row ── */
  if (fr > 0) {
    secBRows +=
      '<tr style="border-bottom:1px solid #ede8e0;background:#faf7f2">' +
        '<td style="padding:8px 12px;color:#bbb;font-size:11px;text-align:center;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;border-right:1px solid #e8e0d8;font-style:italic;color:#7a6a5a">Freight Charges</td>' +
        '<td style="padding:8px 14px;text-align:center;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;text-align:right;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:#3e3a30;border-right:1px solid #e8e0d8">\u20b9' + fmt(fr) + '</td>' +
        (hasgst
          ? '<td style="padding:8px 14px;text-align:right;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
            '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:#3e3a30">\u20b9' + fmt(fr) + '</td>'
          : '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:#3e3a30">\u20b9' + fmt(fr) + '</td>'
        ) +
      '</tr>';
  }

  /* ── Other charges row ── */
  if (oth > 0) {
    secBRows +=
      '<tr style="border-bottom:1px solid #ede8e0;background:#faf7f2">' +
        '<td style="padding:8px 12px;color:#bbb;font-size:11px;text-align:center;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;border-right:1px solid #e8e0d8;font-style:italic;color:#7a6a5a">Other Charges</td>' +
        '<td style="padding:8px 14px;text-align:center;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;text-align:right;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
        '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;color:#3e3a30;border-right:1px solid #e8e0d8">\u20b9' + fmt(oth) + '</td>' +
        (hasgst
          ? '<td style="padding:8px 14px;text-align:right;color:#aaa;border-right:1px solid #e8e0d8">&mdash;</td>' +
            '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:#3e3a30">\u20b9' + fmt(oth) + '</td>'
          : '<td style="padding:8px 14px;text-align:right;font-family:monospace;font-size:13px;font-weight:700;color:#3e3a30">\u20b9' + fmt(oth) + '</td>'
        ) +
      '</tr>';
  }

  /* ── Summary block (subtotal / discount / GST / net payable) ── */
  var summaryBlock =
    '<tr style="background:#f0fdf4;border-top:2px solid #c8e8d8">' +
      '<td colspan="' + (totalCols - 1) + '" style="padding:10px 14px;text-align:right;font-weight:700;font-size:13px;color:#1a7040">Sub-Total ' + (hasgst ? '(Excl. Tax)' : '') + '</td>' +
      '<td style="padding:10px 14px;text-align:right;font-family:monospace;font-size:14px;font-weight:700;color:#1a7040">\u20b9' + fmt(subTotal) + '</td>' +
    '</tr>' +
    (disc > 0
      ? '<tr style="border-bottom:1px solid #ede8e0;background:#fff9f0">' +
          '<td colspan="' + (totalCols - 1) + '" style="padding:9px 14px;text-align:right;font-size:13px;color:#a04000">Discount (' + disc + '%)</td>' +
          '<td style="padding:9px 14px;text-align:right;font-family:monospace;font-size:13px;color:#a04000">\u2212 \u20b9' + fmt(discAmt) + '</td>' +
        '</tr>'
      : '') +
    (hasgst
      ? '<tr style="border-bottom:1px solid #ede8e0">' +
          '<td colspan="' + (totalCols - 1) + '" style="padding:9px 14px;text-align:right;font-size:13px;color:#5a4a30">GST @ 18%</td>' +
          '<td style="padding:9px 14px;text-align:right;font-family:monospace;font-size:13px;color:#5a4a30">\u20b9' + fmt(gstAmt) + '</td>' +
        '</tr>'
      : '') +
    '<tr style="background:#c8700a">' +
      '<td colspan="' + (totalCols - 1) + '" style="padding:14px 18px;text-align:right;color:#fff;font-size:15px;font-weight:800;letter-spacing:.04em">NET PAYABLE' + (hasgst ? '' : ' (Excl. GST)') + '</td>' +
      '<td style="padding:14px 18px;text-align:right;font-family:monospace;font-size:24px;font-weight:900;color:#fff">\u20b9' + fmt(netPay) + '</td>' +
    '</tr>';

  /* ── CSS ── */
  var css =
    '*{box-sizing:border-box;margin:0;padding:0}' +
    'body{font-family:"Segoe UI",Arial,sans-serif;font-size:12px;color:#1c1810;background:#fff}' +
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
    'tbody tr:nth-child(even):not([style*="background"]){background:#fdfaf6}' +
    '.terms{margin-top:22px;padding:13px 18px;background:#faf7f2;border:1.5px solid #d8d0c4;border-radius:7px;font-size:12px;line-height:1.9;color:#3e3a30}' +
    '.terms b{color:#1c1810;min-width:110px;display:inline-block}' +
    '.foot{margin-top:20px;padding-top:16px;border-top:1.5px solid #d8d0c4;display:flex;justify-content:space-between;align-items:flex-end;font-size:11px;color:#9a8a78}' +
    '.sig{border:1.5px dashed #c8c0b0;border-radius:7px;padding:22px 28px;text-align:center;min-width:180px}' +
    '.sig-ln{border-top:1px solid #d8c8b0;margin-top:36px;padding-top:6px;font-size:11px}' +
    '.pbt{text-align:center;margin-top:22px}' +
    '@page{size:A4;margin:10mm}' +
    '@media print{.pbt{display:none}.pg{padding:16px 20px}}';

  /* ── Company header ── */
  var logoHtml = CO.logoData
    ? '<img src="' + CO.logoData + '" style="max-height:65px;max-width:150px;object-fit:contain" alt="' + esc(CO.name || 'Company Logo') + '">'
    : '';
  var nameBlock =
    '<div class="co-name">\u2600\uFE0F ' + esc(CO.name || 'MY SOLAR') + '</div>' +
    '<div class="co-info">' +
      esc(CO.tagline || 'Solar Products & Solutions') + '<br>' +
      esc(CO.address || 'Limbdi, Gujarat') +
      (CO.city && CO.city !== CO.address ? ' \u00b7 ' + esc(CO.city) : '') + '<br>' +
      esc(CO.phone || '+91 9722883590') +
      (CO.website ? ' &nbsp;&middot;&nbsp; ' + esc(CO.website) : '') +
      (CO.gstin ? '<br>GSTIN: ' + esc(CO.gstin) : '') +
      (CO.upi ? '<br>UPI: ' + esc(CO.upi) : '') +
    '</div>';

  var coHdr;
  if (CO.logoPos === 'center') {
    coHdr = '<div class="hdr" style="flex-direction:column;align-items:center;text-align:center">' +
      (logoHtml ? '<div style="margin-bottom:10px">' + logoHtml + '</div>' : '') +
      nameBlock + '</div>';
  } else if (CO.logoPos === 'right') {
    coHdr = '<div class="hdr">' + nameBlock + '<div>' + logoHtml + '</div></div>';
  } else {
    coHdr = '<div class="hdr"><div style="display:flex;align-items:center;gap:16px">' +
      (logoHtml ? '<div style="flex-shrink:0">' + logoHtml + '</div>' : '') +
      '<div>' + nameBlock + '</div></div></div>';
  }

  /* ── BOM Detail section (only when includeBOMDetail=true) ── */
  var detailSection = '';
  if (includeBOMDetail) {
    detailSection = '<div class="sec-hdr" style="margin-top:0">Bill of Materials \u2014 Component Detail</div>';
    bsums.forEach(function(bs, bi) {
      if (!(bs.bom.items || []).length) return;
      if (bsums.length > 1) {
        detailSection +=
          '<div style="font-size:11.5px;font-weight:800;color:#7c3e04;padding:8px 14px;background:#f5ede0;border:1.5px solid #e8d0b0;border-bottom:none;margin-top:12px">' +
          (bi + 1) + '. ' + esc(bs.bom.name) +
          (bs.bom.specs ? ' &middot; ' + esc(bs.bom.specs) : '') +
          ' (' + bs.rows.length + ' components)</div>';
      }
      detailSection +=
        '<div class="sec-body"><table><thead><tr>' +
          '<th class="c" style="width:30px">#</th>' +
          '<th>Component / Specification</th>' +
          '<th style="width:90px">Brand</th>' +
          '<th class="c" style="width:42px">Qty</th>' +
          '<th class="r" style="width:90px">Rate \u20b9</th>' +
          '<th class="r" style="width:100px">Sell \u20b9</th>' +
        '</tr></thead><tbody>';
      bs.rows.forEach(function(r, ri) {
        var p = gPr(r.pid), b = gB(r.bid);
        var itemMgn = (r.mr !== null && r.mr !== undefined) ? r.mr : ((bs.bom.margin !== null && bs.bom.margin !== undefined) ? bs.bom.margin : BLD.margin);
        var sellAmt = Math.round(r.rate * (1 + itemMgn / 100) * r.qty);
        detailSection +=
          '<tr style="border-bottom:1px solid #ede8e0">' +
            '<td style="color:#bbb;font-size:10.5px;text-align:center">' + (ri + 1) + '</td>' +
            '<td><b style="font-size:12.5px">' + (p ? esc(p.n) : esc(r.pid)) + '</b>' +
              (p && p.spec ? '<br><span style="font-size:10.5px;color:#9a8a78">' + esc(p.spec) + '</span>' : '') +
            '</td>' +
            '<td style="font-size:12px;color:#5a4a30">' + (b ? esc(b.n) : '&mdash;') + '</td>' +
            '<td style="text-align:center;font-weight:700">' + r.qty + '</td>' +
            '<td style="text-align:right;font-family:monospace;font-size:12px">\u20b9' + fmt(r.rate) + '</td>' +
            '<td style="text-align:right;font-family:monospace;font-size:12px;font-weight:700;color:#1a7040">\u20b9' + fmt(sellAmt) + '</td>' +
          '</tr>';
      });
      detailSection += '</tbody></table></div>';
    });
    detailSection += '<div style="height:20px"></div>';
  }

  /* ── Price Summary section header columns ── */
  var summaryHeader =
    '<th class="c" style="width:38px">#</th>' +
    '<th>Product / Box Description</th>' +
    '<th class="c" style="width:56px">Qty</th>' +
    '<th class="r" style="width:100px">Unit Rate \u20b9</th>' +
    '<th class="r" style="width:110px">Amount \u20b9</th>' +
    (hasgst ? '<th class="r" style="width:90px">GST @18%</th>' : '') +
    '<th class="r" style="width:110px">' + (hasgst ? 'Net Amount \u20b9' : 'Total \u20b9') + '</th>';

  /* ── Assemble and write to popup ── */
  var ST = '<' + 'style>', SE = '<' + '/style>';
  var W = window.open('', '_blank');
  if (!W || W.closed) {
    toast('\u26a0 Popup blocked \u2014 allow popups in browser address bar and retry');
    return;
  }

  W.document.write(
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
    '<title>Quotation \u2013 ' + esc(BLD.qno) + '</title>' +
    ST + css + SE +
    '</head><body><div class="pg">' +

    coHdr +

    '<div style="display:flex;justify-content:flex-end;align-items:flex-start;margin-bottom:20px">' +
      '<div class="doc-block">' +
        '<div class="doc-ttl">QUOTATION</div>' +
        '<div class="doc-no">' + esc(BLD.qno) + '</div>' +
        '<div class="doc-meta">Date: ' + BLD.date + '</div>' +
        '<div class="doc-meta">Valid: ' + esc(BLD.validity) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="meta">' +
      '<div class="mc"><div class="mc-lbl">Customer / Firm</div><div class="mc-val">' + esc(BLD.customer || '\u2014') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Project Name</div><div class="mc-val">' + esc(BLD.project || '\u2014') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Site / Location</div><div class="mc-val">' + esc(BLD.site || '\u2014') + '</div></div>' +
      '<div class="mc"><div class="mc-lbl">Reference No.</div><div class="mc-val">' + esc(BLD.qno) + ' &nbsp;&middot;&nbsp; ' + BLD.date + '</div></div>' +
    '</div>' +

    detailSection +

    '<div class="sec-hdr"' + (includeBOMDetail ? '' : ' style="margin-top:0"') + '>Price Summary &nbsp;/&nbsp; Quotation</div>' +
    '<div class="sec-body"><table><thead><tr>' +
      summaryHeader +
    '</tr></thead>' +
    '<tbody>' + secBRows + summaryBlock + '</tbody>' +
    '</table></div>' +

    '<div class="terms">' +
      '<b>Payment Terms:</b> ' + esc(BLD.terms) + '<br>' +
      '<b>Delivery:</b> ' + esc(BLD.delivery) + '<br>' +
      '<b>Validity:</b> ' + esc(BLD.validity) + '<br>' +
      '<b>Note:</b> ' + esc(CO.noteDefault || 'All prices in INR. GST as applicable per prevailing government norms.') +
    '</div>' +

    '<div class="foot">' +
      '<div>' +
        '<div style="font-weight:700;font-size:12.5px;color:#3e3a30;margin-bottom:4px">' + esc(CO.name || 'MY SOLAR') + '</div>' +
        esc(CO.address || 'Limbdi, Gujarat') + '<br>' +
        esc(CO.phone || '+91 9722883590') +
        (CO.gstin ? '<br>GSTIN: ' + esc(CO.gstin) : '') + '<br>' +
        (CO.bank ? esc(CO.bank) + (CO.ifsc ? ' &nbsp;|&nbsp; IFSC: ' + esc(CO.ifsc) : '') : '') +
      '</div>' +
      '<div class="sig">Authorised Signatory<div class="sig-ln">' + esc(CO.name || 'MY SOLAR') + '</div></div>' +
    '</div>' +

    '<div class="pbt">' +
      '<button onclick="window.print()" style="padding:11px 32px;background:#c8700a;color:#fff;border:none;cursor:pointer;border-radius:7px;font-size:14px;font-weight:700;font-family:inherit">\uD83D\uDDA8 Print / Save as PDF</button>' +
      '&nbsp;&nbsp;' +
      '<button onclick="window.close()" style="padding:11px 20px;background:#f5ede0;color:#7a4a20;border:1.5px solid #e8d0b0;cursor:pointer;border-radius:7px;font-size:14px;font-family:inherit">Close</button>' +
    '</div>' +
    '</div></body></html>'
  );
  W.document.close();
}



function printQNew(id){
  var q=DB.quotes.find(function(q){return q.id===id;});if(!q)return;
  var prev=JSON.parse(JSON.stringify(BLD));
  var boms=q.boms&&q.boms.length?JSON.parse(JSON.stringify(q.boms)):[Object.assign(newBomEntry(q.title),{items:JSON.parse(JSON.stringify(q.items||[])),margin:q.margin||20})];
  BLD=Object.assign({},q,{boms:boms,activeBom:0,margin:q.margin||20,freight:q.freight||0,other:q.other||0});
  printWithBOMSelector();
  setTimeout(function(){BLD=prev;},0);
}

/* ═══════════════════════════════════════════════════════════
   SAVE BOM AS TEMPLATE
═══════════════════════════════════════════════════════════ */
function saveBomAsTemplate(){
  var bom=activeBOM();
  if(!(bom.items||[]).length){toast('\u26a0 Add components first');return;}
  var cost=(bom.items||[]).reduce(function(s,it){return s+effRate(it)*it.qty;},0);
  var cats=['DCDB','ACDB','ACDB+NVR','ACDB+Isolator','Combiner Box','Custom'];
  openMo('Save BOM as Template',
    '<div style="display:flex;flex-direction:column;gap:11px">'+
      '<div><span class="lbl">Template Name</span><input id="st-n" value="'+esc(bom.name)+'" placeholder="DCDB 2IN2OUT MST 1000V"></div>'+
      '<div class="gr2" style="gap:10px"><div><span class="lbl">Category</span><select id="st-cat">'+cats.map(function(c){return '<option>'+c+'</option>';}).join('')+'</select></div>'+
        '<div><span class="lbl">Specs</span><input id="st-sp" value="'+esc(bom.specs||'')+'" placeholder="2\u00d7MCB+SPD \u00b7 1000V"></div></div>'+
      '<div style="background:var(--s2);border-radius:var(--r2);padding:10px 12px;font-size:12px;color:var(--t2)">'+bom.items.length+' components \u00b7 Cost: \u20b9'+fmt(cost)+'</div>'+
    '</div>',
    function(){
      var name=document.getElementById('st-n').value.trim();
      if(!name){toast('\u26a0 Enter a name');return;}
      DB.boms.push({id:'custom_'+uid(),n:name,cat:document.getElementById('st-cat').value,specs:document.getElementById('st-sp').value,items:JSON.parse(JSON.stringify(bom.items)).map(function(it){return {pid:it.pid,bid:it.bid,qty:it.qty};})});
      persistDB();closeMo();toast('\u2713 Template saved: '+name);log('Template saved: '+name);
    });
}

/* ═══════════════════════════════════════════════════════════
   BOM TEMPLATE BUILDER (MASTERS)
═══════════════════════════════════════════════════════════ */
var _tmplItems=[];

function tmplChangeProd(idx, pid){
  if(!_tmplItems[idx]) return;
  _tmplItems[idx].pid=pid;
  _tmplItems[idx].customRate=null; // reset custom rate on product change
  var bf=aB().filter(function(b){return DB.prices[b.id+'_'+pid]!==undefined;});
  _tmplItems[idx].bid = bf.length ? bf[0].id : 'branded';
  renderBomBuilder();
}

function tmplChangeBrand(idx, bid){
  if(!_tmplItems[idx]) return;
  _tmplItems[idx].bid=bid;
  _tmplItems[idx].customRate=null; // reset custom rate, auto-fetch new brand rate
  renderBomBuilder();
}

function tmplSetRate(idx, val, el){
  if(!_tmplItems[idx]) return;
  val = Math.max(0, +val || 0);
  _tmplItems[idx].customRate = val;
  if(el){
    el.style.borderColor='var(--A)';
    el.style.background='var(--Alt)';
    el.style.fontWeight='700';
  }
  /* Update just the total cell — avoid full re-render which loses focus */
  var qty = _tmplItems[idx].qty || 1;
  var totEl = document.getElementById('bbt-tot-'+idx);
  if (totEl) {
    totEl.textContent = val > 0 ? '₹'+fmt(val*qty) : '—';
    totEl.style.color = val > 0 ? 'var(--t0)' : 'var(--R)';
  }
  /* Update grand total */
  var tot = document.getElementById('bb-total');
  if (tot) {
    var tc = _tmplItems.reduce(function(s,it){
      var r=(it.customRate!==undefined&&it.customRate!==null)?it.customRate:(gP(it.bid,it.pid)||0);
      return s+it.qty*r;
    },0);
    tot.innerHTML = '₹'+fmt(tc);
  }
}

function tmplResetRate(idx){
  if(!_tmplItems[idx]) return;
  _tmplItems[idx].customRate=null;
  var autoRate = gP(_tmplItems[idx].bid, _tmplItems[idx].pid)||0;
  var qty = _tmplItems[idx].qty||1;
  /* Update rate input visual */
  var rateEl = document.getElementById('bbt-rate-'+idx);
  if (rateEl) {
    rateEl.value = autoRate;
    rateEl.style.borderColor = 'var(--bdr)';
    rateEl.style.background  = 'transparent';
    rateEl.style.fontWeight  = '400';
    rateEl.title = 'Auto-filled from Price Matrix';
  }
  /* Update total cell */
  var totEl = document.getElementById('bbt-tot-'+idx);
  if (totEl) {
    totEl.textContent = autoRate > 0 ? '₹'+fmt(autoRate*qty) : '—';
    totEl.style.color = autoRate > 0 ? 'var(--t0)' : 'var(--R)';
  }
  /* Rebuild the row to show "auto" label instead of reset button */
  renderBomBuilder();
  toast('↺ Rate reset to Price Matrix');
}


function tmplAddRow(){
  /* Pick a smarter default: same pid as last row for quick repetition */
  var last = _tmplItems.length ? _tmplItems[_tmplItems.length-1] : null;
  _tmplItems.push({
    pid: last ? last.pid : 'misc',
    bid: last ? last.bid : 'branded',
    qty: 1,
    customRate: null
  });
  renderBomBuilder();
  /* Scroll the modal to show the new row */
  setTimeout(function(){
    var wrap = document.getElementById('bb-table-wrap');
    if (wrap) wrap.scrollTop = wrap.scrollHeight;
    var mb = document.querySelector('.mo-bx');
    if (mb) mb.scrollTop = mb.scrollHeight;
  }, 30);
}

function renderBomBuilder(){
  var tbody = document.getElementById('bb-tbody');
  var tot   = document.getElementById('bb-total');
  if (!tbody) return;

  if (!_tmplItems.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="padding:24px;text-align:center;color:var(--t3);font-size:12.5px">'+
      '<div style="font-size:28px;margin-bottom:8px"></div>'+
      'No components yet.<br>Click <b>+ Add Row</b> below to add items.</td></tr>';
    if (tot) tot.innerHTML = '₹0';
    return;
  }

  var ab   = aB();
  /* Build product option groups once (reused per row) */
  var cats = [];
  DB.products.forEach(function(p){ if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });

  var rows = _tmplItems.map(function(it, i) {
    var prod      = gPr(it.pid);
    var pricedB   = ab.filter(function(b){ return DB.prices[b.id+'_'+it.pid] !== undefined; });
    var otherB    = ab.filter(function(b){ return DB.prices[b.id+'_'+it.pid] === undefined; });
    var autoRate  = gP(it.bid, it.pid) || 0;
    var isCustom  = (it.customRate !== undefined && it.customRate !== null);
    var dispRate  = isCustom ? it.customRate : autoRate;
    var hasPriceBadge = autoRate > 0 ? '' : '<span style="font-size:9px;color:var(--R);margin-left:4px">No price</span>';

    var prodSel = cats.map(function(c){
      return '<optgroup label="'+c+'">'+
        DB.products.filter(function(p){ return p.cat===c; }).map(function(p){
          return '<option value="'+p.id+'"'+(it.pid===p.id?' selected':'')+'>'+esc(p.n)+'</option>';
        }).join('')+
      '</optgroup>';
    }).join('');

    var brandSel =
      (pricedB.length
        ? '<optgroup label="\u2713 Has Price">'+
            pricedB.map(function(b){
              return '<option value="'+b.id+'"'+(it.bid===b.id?' selected':'')+'>'+
                esc(b.n)+' \u20b9'+fmt(DB.prices[b.id+'_'+it.pid])+'</option>';
            }).join('')+
          '</optgroup>'
        : '') +
      (otherB.length
        ? '<optgroup label="No Price">'+
            otherB.map(function(b){
              return '<option value="'+b.id+'"'+(it.bid===b.id?' selected':'')+
                ' style="color:var(--t3)">'+esc(b.n)+'</option>';
            }).join('')+
          '</optgroup>'
        : '');

    return '<tr style="border-bottom:1px solid var(--bdr)">'+
      /* # + delete */
      '<td style="padding:5px 6px;color:var(--t3);font-size:11px;text-align:center;width:28px">'+
        '<div style="display:flex;flex-direction:column;align-items:center;gap:1px">'+
          '<span>'+(i+1)+'</span>'+
          '<button onclick="_tmplItems.splice('+i+',1);renderBomBuilder()" '+
            'style="border:none;background:none;cursor:pointer;color:var(--R);font-size:13px;line-height:1;padding:0" '+
            'title="Remove row">\u00d7</button>'+
        '</div>'+
      '</td>'+
      /* Product select + spec below */
      '<td style="padding:4px 6px">'+
        '<select style="min-width:155px;font-size:12.5px;font-weight:600;width:100%" '+
          'onchange="tmplChangeProd('+i+',this.value)">'+prodSel+'</select>'+
        (prod && prod.spec
          ? '<div style="font-size:10px;color:var(--t3);padding:1px 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:200px">'+esc(prod.spec)+'</div>'
          : '')+
        hasPriceBadge+
      '</td>'+
      /* Brand select */
      '<td style="padding:4px 6px">'+
        '<select style="min-width:100px;font-size:12px" '+
          'onchange="tmplChangeBrand('+i+',this.value)">'+brandSel+'</select>'+
      '</td>'+
      /* Qty */
      '<td style="padding:4px 6px">'+
        '<input type="number" value="'+it.qty+'" min="1" '+
          'style="width:52px;text-align:center;font-size:13px;font-weight:600;padding:3px 5px;border:1.5px solid var(--bdr);border-radius:var(--r)" '+
          'onchange="_tmplItems['+i+'].qty=Math.max(1,+this.value||1);renderBomBuilder()">'+
      '</td>'+
      /* Rate */
      '<td style="padding:4px 6px">'+
        '<div style="display:flex;align-items:center;gap:3px">'+
          '<input type="number" value="'+dispRate+'" min="0" id="bbt-rate-'+i+'" '+
            'style="width:75px;text-align:right;font-size:13px;padding:3px 6px;'+
            'border:1.5px solid '+(isCustom?'var(--A)':'var(--bdr)')+';'+
            'border-radius:var(--r);background:'+(isCustom?'var(--Alt)':'transparent')+';'+
            'font-weight:'+(isCustom?'700':'400')+'" '+
            'title="'+(isCustom?'Custom rate \u2014 \u21ba to reset':'Auto-filled from Price Matrix')+'" '+
            'onchange="tmplSetRate('+i+',+this.value,this)">'+
          (isCustom
            ? '<button onclick="tmplResetRate('+i+')" title="Reset to Price Matrix" '+
                'style="border:none;background:none;cursor:pointer;color:var(--A);font-size:14px;padding:1px 2px">\u21ba</button>'
            : '<span style="font-size:9px;color:var(--t3)">auto</span>')+
        '</div>'+
      '</td>'+
      /* Total */
      '<td id="bbt-tot-'+i+'" style="padding:4px 6px;text-align:right;font-family:monospace;font-weight:600;'+
        'color:'+(dispRate>0?'var(--t0)':'var(--R)')+'">'+
        (dispRate>0?'\u20b9'+fmt(dispRate*it.qty):'—')+
      '</td>'+
    '</tr>';
  }).join('');

  tbody.innerHTML = rows;

  var tc = _tmplItems.reduce(function(s, it){
    var r = (it.customRate !== undefined && it.customRate !== null) ? it.customRate : (gP(it.bid,it.pid)||0);
    return s + it.qty * r;
  }, 0);
  if (tot) tot.innerHTML = '\u20b9' + fmt(tc);
}


function openBomGroupManager() {
  function _renderGrps() {
    var g = DB.bomGroups || ['DCDB','ACDB','ACDB+NVR','NVR','ACDB Combiner','Custom'];
    return g.map(function(grp, i){
      var cnt = DB.boms.filter(function(b){return b.cat===grp;}).length;
      return '<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--bdr)">'+
        '<span style="flex:1;font-size:13.5px;font-weight:500">'+catTag(grp)+' <span style="color:var(--t3);font-size:11px">'+cnt+' BOMs</span></span>'+
        '<input id="gg-'+i+'" value="'+esc(grp)+'" style="width:160px;padding:5px 9px;border:1.5px solid var(--bd2);border-radius:var(--ui-r);font-size:13px;background:var(--sf);color:var(--t0);font-family:var(--ft)" onchange="DB.bomGroups['+i+']=this.value.trim();DB.boms.forEach(function(b){if(b.cat===\''+grp+'\')b.cat=this.value.trim();}.bind(this));persistDB();SND.play(\'add\')">'+
        '<button class="xs bR" onclick="'+
          '(function(){'+
            'var g=DB.bomGroups['+i+'];'+
            'var used=DB.boms.filter(function(b){return b.cat===g;}).length;'+
            'if(used&&!confirm(\'Delete group \\"\''+'+g+\'\\"\\ ('+cnt+' BOMs will become uncategorised)?\')){return;}'+
            'DB.boms.forEach(function(b){if(b.cat===g)b.cat=\'Custom\';});'+
            'DB.bomGroups.splice('+i+',1);'+
            'persistDB();SND.play(\'remove\');go(\'masters\');'+
          '})()'+
        '"></button>'+
      '</div>';
    }).join('');
  }
  if(!DB.bomGroups||!DB.bomGroups.length) DB.bomGroups=['DCDB','ACDB','ACDB+NVR','NVR','ACDB Combiner','Custom'];
  openMo(' Manage BOM Groups',
    '<div id="ggr-wrap" style="border:1px solid var(--bdr);border-radius:10px;overflow:hidden;margin-bottom:12px">'+
      _renderGrps()+
    '</div>'+
    '<div style="display:flex;gap:8px">'+
      '<input id="gg-new" class="finp" placeholder="New group name…" style="flex:1">'+
      '<button class="sm bA" onclick="'+
        '(function(){'+
          'var n=document.getElementById(\'gg-new\').value.trim();'+
          'if(!n){toast(\'\\u26a0 Enter a group name\');return;}'+
          'if(!DB.bomGroups)DB.bomGroups=[];'+
          'if(DB.bomGroups.indexOf(n)>=0){toast(\'\\u26a0 Group already exists\');return;}'+
          'DB.bomGroups.push(n);persistDB();SND.play(\'add\');'+
          'document.getElementById(\'gg-new\').value=\'\';'+
          'document.getElementById(\'ggr-wrap\').innerHTML=\'reloading\';'+
          'go(\'masters\');'+
        '})()'+
      '">+ Add</button>'+
    '</div>',
    null);
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='520px';},30);
}

function openBomBuilder(tmplId){
  var t=tmplId?gBom(tmplId):null;
  var cats=(DB.bomGroups&&DB.bomGroups.length)?DB.bomGroups:['DCDB','ACDB','ACDB+NVR','NVR','ACDB Combiner','Custom'];
  _tmplItems=(t&&t.items)?t.items.map(function(it){return {pid:it.pid,bid:it.bid,qty:it.qty,customRate:(it.rate||null)};}):[{pid:'misc',bid:'branded',qty:1,customRate:null}];
  openMo(t?'Edit: '+esc(t.n):'Create New BOM Template',
    '<div style="display:flex;flex-direction:column;gap:12px">'+
      '<div class="mo-field-group">'+
        '<div class="mo-field-row"><span class="mo-field-lbl req">Template Name</span>'+
          '<div class="mo-field-val"><input id="bb-name" value="'+(t?esc(t.n):'')+'" placeholder="DCDB 2IN2OUT MST 1000V"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl req">Category</span>'+
          '<div class="mo-field-val"><select id="bb-cat">'+cats.map(function(c){return '<option'+(t&&t.cat===c?' selected':'')+'>'+c+'</option>';}).join('')+'</select></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Specs</span>'+
          '<div class="mo-field-val"><input id="bb-specs" value="'+(t?esc(t.specs||''):'')+'" placeholder="2×MCB+SPD · 1000V"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Tags</span>'+
          '<div class="mo-field-val"><input id="bb-tags" value="'+(t&&t.tags?esc(t.tags.join(',')):'')+'" placeholder="solar,25kw,rooftop"></div></div>'+
      '</div>'+
      '<div id="bb-table-wrap" style="border:1.5px solid var(--bd2);border-radius:var(--ui-r2);overflow:hidden">>'+
        '<table style="width:100%;border-collapse:collapse;font-size:12.5px">'+
          '<thead style="background:var(--s2)"><tr><th style="padding:6px 8px;width:22px;text-align:left">#</th><th style="padding:6px 8px">Product</th><th style="padding:6px 8px;width:110px">Brand</th><th style="padding:6px 8px;width:56px;text-align:center">Qty</th><th style="padding:6px 8px;width:80px;text-align:right">Rate</th><th style="padding:6px 8px;width:85px;text-align:right">Total</th><th style="padding:6px 8px;width:30px"></th></tr></thead>'+
          '<tbody id="bb-tbody"></tbody>'+
          '<tfoot><tr style="background:var(--Alt)"><td colspan="5" style="padding:7px 8px;text-align:right;font-weight:700;color:var(--Adk)">Total Landing</td><td style="padding:7px 8px;text-align:right;font-family:monospace;font-weight:700;color:var(--A)" id="bb-total">\u20b90</td><td></td></tr></tfoot>'+
        '</table>'+
        '<button onclick="tmplAddRow()" style="width:100%;padding:7px;background:var(--s1);border:none;border-top:1.5px dashed var(--bdr);color:var(--t2);font-size:12px;font-weight:600;cursor:pointer;font-family:inherit">+ Add Row</button>'+
      '</div>'+
    '</div>',
    function(){
      var name=document.getElementById('bb-name').value.trim();
      if(!name){toast('\u26a0 Enter name');return;}
      if(!_tmplItems.length){toast('\u26a0 Add components');return;}
      var items=_tmplItems.map(function(it){var obj={pid:it.pid,bid:it.bid,qty:it.qty};if(it.customRate!==null&&it.customRate!==undefined)obj.rate=it.customRate;return obj;});
      if(t){t.n=name;t.cat=document.getElementById('bb-cat').value;t.specs=document.getElementById('bb-specs').value;t.items=items;t.tags=(document.getElementById('bb-tags').value||'').split(',').map(function(s){return s.trim().toLowerCase();}).filter(Boolean);toast('\u2713 Updated: '+name);}
      else{DB.boms.push({id:'custom_'+uid(),n:name,cat:document.getElementById('bb-cat').value,specs:document.getElementById('bb-specs').value,items:items,tags:(document.getElementById('bb-tags').value||'').split(',').map(function(s){return s.trim().toLowerCase();}).filter(Boolean)});toast('\u2713 Created: '+name);}
      log((t?'Updated':'Created')+' template: '+name);persistDB();closeMo();go('masters');
    });
  setTimeout(function(){
    var mb = document.querySelector('.mo-bx');
    if (mb) {
      mb.style.maxWidth = '760px';
      mb.style.maxHeight = '90vh';
    }
    // Set footer buttons for BOM builder
    var mf = document.getElementById('mo-f');
    if (mf) {
      mf.innerHTML =
        '<button class="sm" onclick="closeMo()">Cancel</button>' +
        '<button class="sm bT" onclick="tmplAddRow()">+ Add Row</button>' +
        '<button class="bA" onclick="moOk()"> Save Template</button>';
    }
    renderBomBuilder();
  }, 80);
}

/* ═══════════════════════════════════════════════════════════
   rMBoms OVERRIDE
═══════════════════════════════════════════════════════════ */
function rMBomsNew(){
  var _bmQ = (typeof bomSearch!=='undefined' && bomSearch) ? bomSearch.toLowerCase() : '';
  var _btag = (typeof _bomTagFilter!=='undefined' && _bomTagFilter) ? _bomTagFilter.toLowerCase() : '';
  var allBoms = DB.boms.filter(function(t){
    if(_bmQ && (t.n+' '+t.cat+' '+(t.specs||'')).toLowerCase().indexOf(_bmQ)<0) return false;
    if(_btag && !(t.tags&&t.tags.some(function(tg){return tg.indexOf(_btag)>=0;}))) return false;
    return true;
  });
  /* Collect all unique tags */
  var allTags=[]; DB.boms.forEach(function(t){(t.tags||[]).forEach(function(tg){if(allTags.indexOf(tg)<0)allTags.push(tg);});});
  var bomSBar = '<div class="flex col g2 mb3">'+
    '<div class="flex ic g2">'+
    '<input placeholder="\uD83D\uDD0D Search templates\u2026" value="'+esc(_bmQ)+'" '+
    'oninput="bomSearch=this.value;go(\'masters\')" '+
    'onkeydown="if(event.key===\'Escape\'){bomSearch=\'\';this.value=\'\';go(\'masters\')}" '+
    'style="flex:1;padding:7px 11px;border:1px solid var(--bdr);border-radius:var(--r2);background:var(--s0);font-family:inherit;font-size:13px;color:var(--t0)">'+
    '<span class="tx-xs tx-m">'+allBoms.length+' template'+(allBoms.length!==1?'s':'')+'</span>'+
    '</div>'+
    (allTags.length?'<div class="flex ic g1" style="flex-wrap:wrap">'+
      '<span style="font-size:11px;font-weight:600;color:var(--t3);white-space:nowrap"> Tags:</span>'+
      allTags.map(function(tg){
        var on=_btag===tg;
        return '<button class="xs'+(on?' bA':'')+'" onclick="_bomTagFilter='+(on?'\'\'':'\'' +tg+ '\'')+'\';go(\'masters\')">'+esc(tg)+'</button>';
      }).join('')+
      (_btag?'<button class="xs" onclick="_bomTagFilter=\'\';go(\'masters\')"> Clear</button>':'')+
    '</div>':'')+
  '</div>';
  if (!allBoms.length) return bomSBar+'<div class="empty card p4"><div class="fw6">No matching templates</div><button class="sm bG mt3" onclick="bomSearch=\'\';go(\'masters\')">Clear Search</button></div>';
  return bomSBar+'<div class="flex col g3">'+
    '<div class="flex ic jb"><div style="font-size:12.5px;color:var(--t2)">'+allBoms.length+(allBoms.length!==DB.boms.length?' of '+DB.boms.length:'')+' templates · click ▶ to expand</div>'+
      '<button class="sm bA" onclick="openBomBuilder(null)">+ Build New Template</button>'+
      '<button class="sm" onclick="openBomGroupManager()"> Manage Groups</button></div>'+
    '<div class="card" style="overflow:hidden"><table>'+
      '<thead><tr>'+
        '<th style="width:22px"></th>'+
        '<th style="min-width:180px">Template Name</th>'+
        '<th style="width:90px">Category</th>'+
        '<th style="min-width:150px">Specs</th>'+
        '<th style="width:52px;text-align:center" class="xs-cell">Items</th>'+
        '<th style="width:88px;text-align:right">Est. Cost ₹</th>'+
        '<th style="width:160px">Actions</th>'+
      '</tr></thead>'+
      '<tbody class="hov" id="bom-tmpl-tbody">'+
      allBoms.map(function(t, ti){
        var cost=t.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
        var isC=t.id.indexOf('custom_')===0||t.id.indexOf('bom_')===0;
        var mainRow='<tr id="btr-'+ti+'" style="cursor:pointer" onclick="toggleBomRow('+ti+')">'+
          '<td style="text-align:center;color:var(--t3);font-size:12px;width:22px;user-select:none">'+
            '<span id="btr-ico-'+ti+'">▶</span>'+
          '</td>'+
          '<td class="fw7 tx-sm">'+esc(t.n)+(isC?'<span class="tag tA" style="margin-left:5px;font-size:9px">Custom</span>':'')+((t.tags&&t.tags.length)?t.tags.map(function(tg){return '<span style="display:inline-block;background:var(--Plt);color:var(--P);border-radius:10px;font-size:9px;padding:1px 6px;margin-left:3px;font-weight:700">'+esc(tg)+'</span>';}).join(''):'')+'</td>'+
          '<td>'+catTag(t.cat)+'</td>'+
          '<td class="tx-xs tx-m">'+esc(t.specs)+'</td>'+
          '<td style="text-align:center;font-weight:700">'+t.items.length+'</td>'+
          '<td class="mono tx-r">₹'+fmt(cost)+'</td>'+
          '<td onclick="event.stopPropagation()"><div class="flex g1">'+
            '<button class="xs bA" onclick="openBomBuilder(this.dataset.id)" data-id="'+t.id+'">\u270F Edit</button>'+
            '<button class="xs bT" onclick="loadAndBuild(this.dataset.id)" data-id="'+t.id+'">Load</button>'+
            '<button class="xs" onclick="cloneBom(this.dataset.id)" data-id="'+t.id+'">Clone</button>'+
            '<button class="xs bR" onclick="delBomTmpl(this.dataset.id)" data-id="'+t.id+'">\u00d7</button>'+
          '</div></td>'+
        '</tr>';
        /* Expanded sub-row with all line items */
        var itemRows=t.items.map(function(it,ii){
          var p=gPr(it.pid), b=gB(it.bid), rate=gP(it.bid,it.pid)||0;
          return '<tr style="background:var(--s1);border-bottom:1px solid var(--bdr)">'+
            '<td></td>'+
            '<td colspan="2" style="padding:5px 10px 5px 28px;font-size:12px">'+
              '<span style="color:var(--t3);margin-right:6px">'+(ii+1)+'.</span>'+
              '<span class="fw6">'+(p?esc(p.n):esc(it.pid))+'</span>'+
              (p&&p.spec?'<span style="color:var(--t3);font-size:11px;margin-left:6px">'+esc(p.spec)+'</span>':'')+'</td>'+
            '<td style="padding:5px 10px;font-size:12px;color:var(--t2)">'+(b?esc(b.n):'—')+'</td>'+
            '<td style="text-align:center;font-weight:700;font-size:12px">'+it.qty+'</td>'+
            '<td class="mono tx-r" style="font-size:12px;color:var(--t2)">'+
              (rate?'₹'+fmt(rate):'<span style="color:var(--R)">No price</span>')+
            '</td>'+
            '<td style="font-size:12px;font-family:monospace;text-align:right;color:var(--t0)">'+
              (rate?'₹'+fmt(rate*it.qty):'—')+'</td>'+
          '</tr>';
        }).join('');
        var subRow='<tr id="btr-sub-'+ti+'" style="display:none">'+
          '<td colspan="7" style="padding:0">'+
            '<table style="width:100%;border-collapse:collapse">'+
              itemRows+
              '<tr style="background:var(--Alt);border-top:1.5px solid var(--Amd)">'+
                '<td colspan="4" style="padding:6px 10px 6px 28px;font-size:11.5px;font-weight:700;color:var(--Adk)">Total Landing Cost</td>'+
                '<td></td>'+
                '<td></td>'+
                '<td class="mono" style="padding:6px 10px;text-align:right;font-weight:800;color:var(--A);font-size:13px">₹'+fmt(cost)+'</td>'+
              '</tr>'+
            '</table>'+
          '</td>'+
        '</tr>';
        return mainRow+subRow;
      }).join('')+
      '</tbody></table>'+
    '</div>'+
  '</div>';
}

function toggleBomRow(idx) {
  var sub = document.getElementById('btr-sub-'+idx);
  var ico = document.getElementById('btr-ico-'+idx);
  if (!sub) return;
  var open = sub.style.display === 'none' || sub.style.display === '';
  sub.style.display = open ? 'table-row' : 'none';
  if (ico) ico.textContent = open ? '▼' : '▶';
}


/* ═══════════════════════════════════════════════════════════
   CATEGORIES MASTER
═══════════════════════════════════════════════════════════ */
function rMCats(){
  var cats=DB.product_cats||[];
  return '<div class="flex ic jb" style="margin-bottom:12px">'+
      '<div class="flex ic g2"><span class="fw7 tx-sm">Categories</span><span style="font-size:11px;color:var(--t3)">'+cats.length+' categories</span></div>'+
      ''+
    '</div>'+
    '<div style="background:var(--s2);border:1.5px solid var(--bdr);border-radius:var(--r2);padding:12px 14px;font-size:13px;color:var(--t2);margin-bottom:14px;line-height:1.65">Manage product categories used in Product Master and BOM Builder. <b style="color:var(--t1)">Edit inline</b>, add or delete.</div>'+
    '<div class="cat-grid">'+
    cats.map(function(c,i){
      return '<div class="cat-card"><span style="width:20px;height:20px;border-radius:50%;background:var(--Alt);color:var(--Adk);font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">'+(i+1)+'</span>'+
        '<input value="'+esc(c)+'" oninput="DB.product_cats['+i+']=this.value" onblur="persistDB()">'+
        '<button class="xs bR" onclick="delCat('+i+')">\u00d7</button></div>';
    }).join('')+
    '</div>'+
    '<div class="flex ic jb mt2">'+
    '<div style="font-size:11.5px;color:var(--t2)"><b>Tip:</b> Edits auto-save on blur.</div>'+
    '<button class="sm bT" onclick="persistDB();toast(\'\u2713 Categories saved\')">Save</button>'+
    '</div>';
}
function addCat(){if(!DB.product_cats)DB.product_cats=[];DB.product_cats.push('New Category');persistDB();go('masters');toast('✓ Category added');}
function delCat(i){var n=DB.product_cats[i];if(!confirm('Delete "'+n+'"? Products move to Others.'))return;DB.product_cats.splice(i,1);DB.products.forEach(function(p){if(p.cat===n)p.cat='Others';});persistDB();go('masters');toast('Category deleted');}

/* ═══════════════════════════════════════════════════════════
   THEME
═══════════════════════════════════════════════════════════ */
function setTh(t){
  document.documentElement.setAttribute('data-theme',t);
  document.querySelectorAll('[data-th]').forEach(function(el){el.classList.toggle('on',el.dataset.th===t);});
  try{localStorage.setItem('ms_th',t);}catch(e){}
}
function restorePrefs(){
  try {
    var t = localStorage.getItem('ms_th');
    if (t) {
      if (t.startsWith('__custom__')) {
        // Custom theme — applied after loadCustomThemes in _initApp
        setTimeout(function(){
          var id = t.replace('__custom__','');
          if (_customThemes[id]) applyCustomTheme(id);
          else setTh('warm'); // fallback if custom theme deleted
        }, 200);
      } else {
        setTh(t);
      }
    }
  } catch(e) {}
}



/* ═══════════════════════════════════════════════════════════
   THEME EDITOR ENGINE
═══════════════════════════════════════════════════════════ */
var _customThemes = {};
function loadCustomThemes(){
  try{var r=localStorage.getItem('ms_custom_themes');if(r)_customThemes=JSON.parse(r)||{};}catch(e){}
  if(typeof renderSavedThemes==='function')renderSavedThemes();
}
function saveCustomTheme(name){
  if(!name)return;
  var vars=(typeof snapVars==='function')?snapVars():{};
  var id='ct_'+Date.now();
  _customThemes[id]={name:name,vars:vars};
  try{localStorage.setItem('ms_custom_themes',JSON.stringify(_customThemes));}catch(e){}
  toast('\u2713 Theme saved: '+name);
  if(typeof renderSavedThemes==='function')renderSavedThemes();
}
function deleteCustomTheme(id){
  delete _customThemes[id];
  try{localStorage.setItem('ms_custom_themes',JSON.stringify(_customThemes));}catch(e){}
  toast('Theme deleted');
  if(typeof renderSavedThemes==='function')renderSavedThemes();
}


/* ── CORE HELPERS ─────────────────────────────────────────── */
function teRgbToHex(rgb) {
  var m = rgb.match(/\d+/g);
  if (!m || m.length < 3) return '#000000';
  return '#' + m.slice(0,3).map(function(x){ return (+x).toString(16).padStart(2,'0'); }).join('');
}
function teHexToRgb(hex) {
  var r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return {r:r,g:g,b:b};
}
function teLighten(hex, amount) {
  var c=teHexToRgb(hex);
  c.r=Math.min(255,Math.round(c.r+(255-c.r)*amount));
  c.g=Math.min(255,Math.round(c.g+(255-c.g)*amount));
  c.b=Math.min(255,Math.round(c.b+(255-c.b)*amount));
  return '#'+[c.r,c.g,c.b].map(function(x){return x.toString(16).padStart(2,'0')}).join('');
}
function teDarken(hex, amount) {
  var c=teHexToRgb(hex);
  c.r=Math.max(0,Math.round(c.r*(1-amount)));
  c.g=Math.max(0,Math.round(c.g*(1-amount)));
  c.b=Math.max(0,Math.round(c.b*(1-amount)));
  return '#'+[c.r,c.g,c.b].map(function(x){return x.toString(16).padStart(2,'0')}).join('');
}
function teContrastRatio(hex1, hex2) {
  function lum(hex) {
    var c=teHexToRgb(hex);
    var rgb=[c.r/255,c.g/255,c.b/255].map(function(v){
      return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);
    });
    return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
  }
  var l1=lum(hex1),l2=lum(hex2);
  var bright=Math.max(l1,l2),dark=Math.min(l1,l2);
  return (bright+0.05)/(dark+0.05);
}

/* ── LIVE EDIT HANDLERS ─────────────────────────────────── */
function teSet(varName, val) {
  if (!val || !/^#[0-9a-fA-F]{6}$/.test(val)) return;
  document.documentElement.style.setProperty(varName, val);
  // Sync hex input
  var hexId = 'te-' + varName.replace('--','') + '-hex';
  var hexEl = document.getElementById(hexId);
  if (hexEl) hexEl.value = val;
  teUpdateContrast();
}
function teHex(varName, val) {
  if (!/^#[0-9a-fA-F]{6}$/.test(val)) return;
  document.documentElement.style.setProperty(varName, val);
  // Sync color swatch
  var swId = 'te-' + varName.replace('--','');
  var swEl = document.getElementById(swId);
  if (swEl) swEl.value = val;
  teUpdateContrast();
}
function teSlider(varName, val, unit) {
  document.documentElement.style.setProperty(varName, val + (unit||''));
}
function teAutoVar(srcVar, destVar, mode, amount) {
  var s = getComputedStyle(document.documentElement);
  var hex = s.getPropertyValue(srcVar).trim();
  if (hex.startsWith('rgb')) hex = teRgbToHex(hex);
  if (!/^#/.test(hex)) return;
  var result = (mode==='dark') ? teDarken(hex,amount) : teLighten(hex,amount);
  document.documentElement.style.setProperty(destVar, result);
  var id = 'te-' + destVar.replace('--','');
  var sw=document.getElementById(id); if(sw) sw.value=result;
  var hx=document.getElementById(id+'-hex'); if(hx) hx.value=result;
}
function teAutoLight(srcVar, destVar) { teAutoVar(srcVar, destVar, 'light', 0.88); }
function teUpdateContrast() {
  var el = document.getElementById('te-contrast-bar');
  if (!el) return;
  var s = getComputedStyle(document.documentElement);
  var bg  = s.getPropertyValue('--s0').trim(); if(bg.startsWith('rgb')) bg=teRgbToHex(bg);
  var txt = s.getPropertyValue('--t0').trim(); if(txt.startsWith('rgb')) txt=teRgbToHex(txt);
  var acc = s.getPropertyValue('--A').trim();  if(acc.startsWith('rgb')) acc=teRgbToHex(acc);
  if (!/^#/.test(bg)||!/^#/.test(txt)) return;
  var ratio = teContrastRatio(bg, txt);
  var wcag  = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA Large' : 'Fail';
  var col   = ratio >= 4.5 ? 'var(--T)' : ratio >= 3 ? 'var(--A)' : 'var(--R)';
  el.innerHTML = 'Contrast (BG/Text): <b style="color:'+col+'">'+ratio.toFixed(1)+':1 '+wcag+'</b>';
}

/* ── POPULATE EDITOR ─────────────────────────────────────── */
function populateEditor() {
  var s = getComputedStyle(document.documentElement);
  var fields = [
    '--A','--Alt','--Amd','--Adk',
    '--bg','--s0','--s1','--s2','--s3','--bdr','--bdr2',
    '--t0','--t1','--t2','--t3',
    '--T','--Tlt','--Tdk','--R','--Rlt','--Rmd','--G','--Glt',
    '--B','--Blt','--P','--Plt'
  ];
  fields.forEach(function(varName) {
    var val = s.getPropertyValue(varName).trim();
    if (!val) return;
    if (val.startsWith('rgb')) val = teRgbToHex(val);
    if (!/^#/.test(val)) return;
    var id = 'te-' + varName.replace('--','');
    var sw=document.getElementById(id); if(sw) sw.value=val;
    var hx=document.getElementById(id+'-hex'); if(hx) hx.value=val;
  });
  // Radius sliders
  var rVals = {'--r':'te-r-rng','--r2':'te-r2-rng','--r3':'te-r3-rng','--r4':'te-r4-rng'};
  var rDisplays = {'--r':'te-r-val','--r2':'te-r2-val','--r3':'te-r3-val','--r4':'te-r4-val'};
  Object.keys(rVals).forEach(function(v){
    var px = parseInt(s.getPropertyValue(v))||0;
    var sl=document.getElementById(rVals[v]); if(sl) sl.value=px;
    var lbl=document.getElementById(rDisplays[v]); if(lbl) lbl.textContent=px+'px';
  });
  teUpdateContrast();
}

/* ── SNAP ALL VARS ───────────────────────────────────────── */
function snapVars() {
  var s = getComputedStyle(document.documentElement);
  var keys = [
    '--bg','--s0','--s1','--s2','--s3','--bdr','--bdr2',
    '--t0','--t1','--t2','--t3',
    '--A','--Alt','--Amd','--Adk',
    '--T','--Tlt','--Tdk','--B','--Blt',
    '--R','--Rlt','--Rmd','--G','--Glt',
    '--P','--Plt','--sh','--sh2','--sh3',
    '--r','--r2','--r3','--r4',
    '--font','--font-mono','--ease'
  ];
  var out = {};
  keys.forEach(function(k) {
    var val = s.getPropertyValue(k).trim();
    if (val) out[k] = val;
  });
  return out;
}

/* ── RANDOM ACCENT ───────────────────────────────────────── */
function teRandomAccent() {
  var palettes = [
    ['#c8700a','#fef3e5','#e07f1a','#7c3e04'],  // warm amber
    ['#2563eb','#eff6ff','#3b82f6','#1e40af'],  // classic blue
    ['#7c3aed','#f5f3ff','#8b5cf6','#4c1d95'],  // purple
    ['#059669','#ecfdf5','#10b981','#065f46'],  // emerald
    ['#dc2626','#fef2f2','#ef4444','#991b1b'],  // red
    ['#0891b2','#ecfeff','#06b6d4','#164e63'],  // cyan
    ['#d97706','#fffbeb','#f59e0b','#92400e'],  // amber
    ['#be185d','#fdf2f8','#ec4899','#831843'],  // pink
    ['#0f766e','#f0fdfa','#14b8a6','#134e4a'],  // teal-green
    ['#6d28d9','#f5f3ff','#7c3aed','#3b0764'],  // violet
  ];
  var p = palettes[Math.floor(Math.random()*palettes.length)];
  var vars = {'--A':p[0],'--Alt':p[1],'--Amd':teLighten(p[0],0.25),'--Adk':teDarken(p[0],0.5)};
  Object.keys(vars).forEach(function(k){ document.documentElement.style.setProperty(k,vars[k]); });
  // Update swatches
  Object.keys(vars).forEach(function(k){
    var id='te-'+k.replace('--','');
    var sw=document.getElementById(id); if(sw) sw.value=vars[k];
    var hx=document.getElementById(id+'-hex'); if(hx) hx.value=vars[k];
  });
  teUpdateContrast();
  toast(' New accent applied — save to keep it');
}

/* ── COPY CSS ─────────────────────────────────────────────── */
function teCopyCSS() {
  var vars = snapVars();
  var lines = [':root {'];
  Object.keys(vars).forEach(function(k){ lines.push('  '+k+': '+vars[k]+';'); });
  lines.push('}');
  var css = lines.join('\n');
  navigator.clipboard ? navigator.clipboard.writeText(css).then(function(){ toast(' CSS variables copied to clipboard'); })
    : (function(){ var ta=document.createElement('textarea');ta.value=css;document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);toast(' CSS copied'); })();
}

/* ── RESET ───────────────────────────────────────────────── */
function resetEditorToBase() {
  var t = localStorage.getItem('ms_th') || 'warm';
  if (t.startsWith('__custom__')) t = 'warm';
  setTh(t);
  // Clear inline style overrides
  var root = document.documentElement;
  var keys = Object.keys(snapVars());
  keys.forEach(function(k){ root.style.removeProperty(k); });
  setTimeout(populateEditor, 60);
  toast('↺ Reset to "' + t + '" theme');
}

/* ── SAVE / APPLY / DELETE CUSTOM THEMES ────────────────── */

function applyCustomTheme(id) {
  var t = _customThemes[id]; if(!t) return;
  document.documentElement.removeAttribute('data-theme');
  // Remove any existing inline vars first
  var root = document.documentElement;
  Object.keys(snapVars()).forEach(function(k){ root.style.removeProperty(k); });
  // Apply all vars
  Object.keys(t.vars).forEach(function(k){ root.style.setProperty(k, t.vars[k]); });
  // Update swatch highlights
  document.querySelectorAll('.sw').forEach(function(el){ el.classList.remove('on'); });
  document.querySelectorAll('.ts-card').forEach(function(el){ el.classList.toggle('active', el.dataset.id===id); });
  try { localStorage.setItem('ms_th', '__custom__'+id); } catch(e){}
}

function editCustomTheme(id) {
  var t = _customThemes[id]; if(!t) return;
  applyCustomTheme(id);
  var nameEl = document.getElementById('te-name'); if(nameEl) nameEl.value = t.name;
  switchThemeTab('editor');
  setTimeout(populateEditor, 60);
}

/* ── RENDER SAVED THEMES ─────────────────────────────────── */
function renderSavedThemes() {
  var list = document.getElementById('tp-saved-list');
  var wrap = document.getElementById('tp-saved-wrap');
  if (!list || !wrap) return;
  var ids = Object.keys(_customThemes);
  wrap.style.display = ids.length ? '' : 'none';
  if (!ids.length) { list.innerHTML = ''; return; }
  list.innerHTML = ids.map(function(id){
    var t = _customThemes[id];
    var a  = (t.vars['--A']  ||'#888');
    var bg = (t.vars['--bg'] ||'#f5f2ed');
    var s2 = (t.vars['--s2'] ||'#e8e4dc');
    var isActive = (localStorage.getItem('ms_th') === '__custom__'+id);
    return '<div class="ts-card'+(isActive?' active':'')+'" data-cid="'+esc(id)+'">'+
      '<div class="ts-dot-row">'+
        '<div class="ts-dot" style="background:'+a+'"></div>'+
        '<div class="ts-dot" style="background:'+bg+'"></div>'+
        '<div class="ts-dot" style="background:'+s2+'"></div>'+
      '</div>'+
      '<div class="ts-name" title="'+esc(t.name)+'">'+esc(t.name)+'</div>'+
      '<div class="ts-actions">'+
        '<button class="ts-btn ts-apply" data-cid="'+esc(id)+'" title="Apply">Apply</button>'+
        '<button class="ts-btn ts-edit"  data-cid="'+esc(id)+'" title="Edit"><svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14.5 2.5l3 3L6 17H3v-3z"/></svg></button>'+
        '<button class="ts-btn del ts-del" data-cid="'+esc(id)+'" title="Delete"><svg width="11" height="11" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg></button>'+
      '</div>'+
    '</div>';
  }).join('');
  // Bind events via delegation
  list.querySelectorAll('.ts-card').forEach(function(card){
    card.addEventListener('click', function(e){
      var btn = e.target.closest('button');
      if (!btn) { applyCustomTheme(this.dataset.cid); return; }
      e.stopPropagation();
      var cid = btn.dataset.cid;
      if (btn.classList.contains('ts-apply')) applyCustomTheme(cid);
      else if (btn.classList.contains('ts-edit'))  editCustomTheme(cid);
      else if (btn.classList.contains('ts-del'))   deleteCustomTheme(cid);
    });
  });
}


/* ── EXPORT / IMPORT ─────────────────────────────────────── */
function exportThemeJSON() {
  var vars = snapVars();
  var name = (document.getElementById('te-name')||{}).value || 'my-theme';
  var data = JSON.stringify({ name:name, version:'1', vars:vars }, null, 2);
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download = (name.replace(/\s+/g,'_')||'theme') + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('✓ Theme exported as JSON');
}
function importThemeJSON(input) {
  var file = input.files[0]; if(!file) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data = JSON.parse(e.target.result);
      if (!data.vars) throw new Error('Invalid theme file — missing vars');
      Object.keys(data.vars).forEach(function(k){
        document.documentElement.style.setProperty(k, data.vars[k]);
      });
      var nameEl = document.getElementById('te-name');
      if (nameEl && data.name) nameEl.value = data.name;
      setTimeout(populateEditor, 60);
      toast('✓ Theme "' + (data.name||'imported') + '" applied — Save to keep it');
    } catch(ex) {
      toast(' Could not import: ' + ex.message);
    }
  };
  reader.readAsText(file);
  input.value = '';
}

/* ── SWITCH TAB ──────────────────────────────────────────── */


function _tpShapeUpdate(){}
function switchThemeTab(tab) {
  document.querySelectorAll('.tp-tab').forEach(function(el){ el.classList.toggle('on', el.dataset.tab===tab); });
  var uiEl = document.getElementById('tptab-uisettings');
  if (uiEl) uiEl.style.display = (tab==='uisettings') ? 'block' : 'none';
  if (tab==='uisettings') setTimeout(_tpShapeUpdate, 20);
  var presets = document.getElementById('tptab-presets');
  var editor  = document.getElementById('tptab-editor');
  if (presets) { presets.style.display = tab==='presets' ? '' : 'none'; }
  if (editor)  { editor.style.display  = tab==='editor'  ? 'flex' : 'none'; }
  if (tab === 'editor') {
    setTimeout(populateEditor, 30);
  }
}

/* ── OPEN / CLOSE ─────────────────────────────────────────── */



/* ── LOAD / RESTORE ──────────────────────────────────────── */


/* ── LEGACY ALIASES (backward compat for any inline calls) ── */
var snapVars       = snapVars;
var applyVarsLive  = function(vars){ Object.keys(vars).forEach(function(k){ document.documentElement.style.setProperty(k,vars[k]); }); };
var liveVar        = function(v,val){ teSet(v,val); };
var hexToSwatch    = function(id,val){ var vn='--'+id.replace('te-','').replace(/-hex$/,''); teHex(vn,val); };
var hexLighten     = teLighten;
var hexDarken      = teDarken;
var rgbToHex       = teRgbToHex;
var autoLighten    = function(src,dest){ teAutoVar(src,dest,'light',0.88); };
var autoDarken     = function(src,dest){ teAutoVar(src,dest,'dark',0.55); };


// openTP — open theme settings page
function openTP() { go('settings'); }
var _origOpenTP = openTP;
openTP = function() {
  _origOpenTP();
  // If editor tab is active, repopulate
  var editorTab = document.getElementById('tptab-editor');
  if (editorTab && editorTab.style.display !== 'none') {
    setTimeout(populateEditor, 60);
  }
  renderSavedThemes();
};

// Override old functions with new multi-BOM versions
newQuote   = newQuoteNew;
rBuild     = rBuildNew;
stepNext   = stepNextNew;
updSum     = updSumNew;
onQty      = onQtyNew;
onRate     = onRateNew;
onBrand    = onBrandNew;
onNote     = onNoteNew;
addRow     = addRowNew;
delRow     = delRowNew;
clearBom   = clearBomNew;
batchBrand = batchBrandNew;
loadTmpl   = loadTmplNew;
resetRate  = resetRateNew;
saveQuote  = saveQuoteNew;
editQ      = editQNew;
printQuote = printQuoteNew;
printQ     = printQNew;
rMBoms     = rMBomsNew;
function onProdNew(sel, id) {
  var _bom = activeBOM();
  if (!_bom) return;
  var it = (_bom.items||[]).find(function(i){ return i.id===id; });
  if (!it) return;
  var pid = sel.value;
  bldSnap('Set product');
  it.pid = pid; it.cr = null;
  var bf = aB().filter(function(b){ return DB.prices[b.id+'_'+pid] !== undefined; });
  if (bf.length) it.bid = bf[0].id;
  var bs = document.getElementById('bbr'+id);
  if (bs) {
    var pB = aB().filter(function(b){ return DB.prices[b.id+'_'+pid]!==undefined; });
    var oB = aB().filter(function(b){ return DB.prices[b.id+'_'+pid]===undefined; });
    bs.innerHTML = (pB.length ? '<optgroup label="✓ Has Price">' +
      pB.map(function(b){ return '<option value="'+b.id+'"'+(b.id===it.bid?' selected':'')+'>'+esc(b.n)+' ₹'+fmt(DB.prices[b.id+'_'+pid])+'</option>'; }).join('') +
      '</optgroup>' : '') +
      (oB.length ? '<optgroup label="No Price">' +
      oB.map(function(b){ return '<option value="'+b.id+'"'+(b.id===it.bid?' selected':'')+' style="color:var(--t3)">'+esc(b.n)+'</option>'; }).join('') +
      '</optgroup>' : '');
    bs.value = it.bid;
  }
  var rate = effRate(it), tot = rate * it.qty;
  var re2 = document.getElementById('brt'+id);
  if (re2) { re2.value = rate; re2.classList.remove('cr'); }
  var te = document.getElementById('btot'+id);
  if (te) te.textContent = '₹'+fmt(tot);
  updSumNew();
}

onProd     = function(sel,id){onProdNew(sel,id);};

// Add profile route to go()
var _origGo = go;
go = function(pg) {
  if (pg === 'profile') {
    PAGE = pg;
    document.querySelectorAll('.sni,.ni').forEach(function(n){n.classList.remove('on');});
    var ni = document.getElementById('sni-profile');
    if(ni) ni.classList.add('on');
    var _tb1=document.getElementById('tbt');if(_tb1)_tb1.textContent='Company Profile';
    var _tb2=document.getElementById('tbs');if(_tb2)_tb2.textContent='Company details, logo & quotation settings';
    var _ta=document.getElementById('tbar-acts'); if(_ta) _ta.innerHTML='';
    var _tw_p=document.getElementById('tbar-wrap'); if(_tw_p) _tw_p.style.display='flex';
    document.getElementById('cnt').innerHTML = rProfile();
    setTimeout(refreshProfileStatus, 50);
    return;
  }
  _origGo(pg);
};

// Add product_cats to DB if missing
if (!DB.product_cats) DB.product_cats = ['Enclosure','DC Protection','AC Protection','AC Control','Wiring','Cable','Glands & Lugs','Structural','Indicators','Others'];

// Override masters tab routing to include categories and new rMBoms
var _origRMasters = typeof rMasters !== 'undefined' ? rMasters : null;
rMasters = function() {
  var k = typeof mTab !== 'undefined' ? mTab : 'brands';
  var content = k==='cats'?rMCats():k==='products'?rMProds():k==='boms'?rMBomsNew():rMBrands();
  var tabs = [
    ['brands','Brands'],['cats','Categories'],['products','Products'],['boms','BOM Templates']
  ];
  var th = '';
  for(var i=0;i<tabs.length;i++){
    var cls = 'mtab'+(k===tabs[i][0]?' on':'');
    th += '<button class="'+cls+'" data-k="'+tabs[i][0]+'" onclick="switchMTab(this.dataset.k)">'+tabs[i][1]+'</button>';
  }
  var addLabels = {brands:'+ Add Brand',cats:'+ Add Category',products:'+ Add Product',boms:'+ Build Template'};
  var addFns    = {brands:'addBrand()',cats:'addCat()',products:'addProduct()',boms:'openBomBuilder(null)'};
  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0">'+
    '<div class="mtabs" style="flex:1;margin-bottom:0">'+th+'</div>'+
    '<button class="bA sm" id="m-addbtn" style="flex-shrink:0;margin:0 0 0 10px">+ Add</button>'+
  '</div>'+
  '<div style="margin-bottom:18px"></div>'+
  content;
};
function switchMTab(t){mTab=t;go('masters');}


/* ─────────────────────────────────────────────────────────────
   GLOBAL SEARCH ENGINE
───────────────────────────────────────────────────────────── */
var _gsQ = '', _gsActive = -1, _gsResults = [], _gsFilter = 'all', _gsDebounce = null;
var _gsFilters = [
  {k:'all',     label:'All',       icon:'&#x1F50E;'},
  {k:'quotes',  label:'Quotes',    icon:'&#x1F4CB;'},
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
  var panel = document.getElementById('osearchResults');
  var _osp=document.getElementById('osearchPanel');if(_osp){_osp.style.display=_gsQ.length>0?'block':'none';}if (panel) panel.style.display = _gsQ.length > 0 ? 'block' : 'none';
}

function gSearchFocus() {
  var panel = document.getElementById('osearchResults');
  if (panel && _gsQ.length > 0) panel.style.display = 'block';
}

function gSearchBlur() {
  var panel = document.getElementById('osearchResults');
  if (panel) panel.style.display = 'none';
}

function gSearchKey(e) {
  if (e.key==='Escape'){gSearchClear();return;}
  if (e.key==='Enter'){e.preventDefault();if(_gsActive>=0)gSearchGo(_gsActive);return;}
  var items=document.querySelectorAll('.gs-item'); if(!items.length)return;
  if(e.key==='ArrowDown'){e.preventDefault();_gsActive=Math.min(_gsActive+1,items.length-1);gSearchHighlight(items);}
  else if(e.key==='ArrowUp'){e.preventDefault();_gsActive=Math.max(_gsActive-1,0);gSearchHighlight(items);}
}

function gSearchHighlight(items) {
  items.forEach(function(el, i) { el.classList.toggle('gs-active', i === _gsActive); });
  if (items[_gsActive]) items[_gsActive].scrollIntoView({block:'nearest'});
}

function gSearchClear() {
  _gsQ = '';
  var inp = document.getElementById('gsearch');
  if (inp) inp.value = '';
  var panel = document.getElementById('osearchResults');
  if (panel) panel.style.display = 'none';
}

function gSearchSetFilter(f) {
  _gsFilter = f; _gsActive = -1;
  gSearchRender();
}

// ── SEARCH ENGINE ──────────────────────────────────────────────
function gSearch(q, filter) {
  var lq = q.toLowerCase();
  var results = [];

  // ── Parse conditional operators ──
  // Supports: status:won  margin:>20  cost:<5000  cat:DCDB  date:2025
  var conditions = {};
  var cleanQ = lq.replace(/(\w+):([^\s]+)/g, function(_, key, val) {
    conditions[key] = val; return '';
  }).trim();

  function matchCond(obj) {
    for (var k in conditions) {
      var cv = conditions[k];
      if (k === 'status' && obj.status && !obj.status.startsWith(cv)) return false;
      if (k === 'cat' && obj.cat && !obj.cat.toLowerCase().includes(cv)) return false;
      if ((k === 'margin' || k === 'mgn') && obj.margin !== undefined && obj.margin !== null) {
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
          sub: (q.project||q.title) + (q.status ? ' \u00b7 ' + q.status : '') + ' \u00b7 \u20b9' + fmt(q.final||q.sell),
          tag: q.status, tagClass: {draft:'tR',sent:'tB',won:'tT',lost:'tR',invoiced:'tA'}[q.status]||'',
          icon: '\ud83d\udccb', action: function(id){ return function(){ editQ(id); gSearchClear(); }; }(q.id)
        });
      }
    });
  }

  // ── BOM TEMPLATES ──
  if (filter === 'all' || filter === 'boms') {
    DB.boms.forEach(function(b) {
      var text = [b.n, b.cat, b.specs].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:b.cat})) {
        var cost = b.items.reduce(function(s,i){return s+i.qty*(gP(i.bid,i.pid)||0);},0);
        results.push({
          type: 'bom', id: b.id,
          title: b.n,
          sub: b.cat + (b.specs?' \u00b7 '+b.specs:'') + ' \u00b7 ' + b.items.length + ' items \u00b7 \u20b9' + fmt(cost),
          tag: b.cat, tagClass: 'tA',
          icon: '\ud83d\udcd0',
          action: function(bid){ return function(){ showBomBreakdown(bid); gSearchClear(); }; }(b.id)
        });
      }
    });
  }

  // ── PRODUCTS ──
  if (filter === 'all' || filter === 'products') {
    DB.products.forEach(function(p) {
      var text = [p.n, p.cat, p.spec].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:p.cat})) {
        results.push({
          type: 'product', id: p.id,
          title: p.n,
          sub: p.cat + (p.spec?' \u00b7 '+p.spec:''),
          tag: p.cat, tagClass: '',
          icon: '\ud83d\uddc2\ufe0f',
          action: function(){ go('masters'); mTab='products'; gSearchClear(); }
        });
      }
    });
  }

  // ── BRANDS ──
  if (filter === 'all' || filter === 'brands') {
    DB.brands.forEach(function(b) {
      var text = [b.n, b.cat, b.note].filter(Boolean).join(' ');
      if ((matchText(text) || !cleanQ) && matchCond({cat:b.cat})) {
        results.push({
          type: 'brand', id: b.id,
          title: b.n,
          sub: b.cat + (b.note?' \u00b7 '+b.note:'') + (b.on?'':' \u00b7 Inactive'),
          tag: b.on?'Active':'Off', tagClass: b.on?'tT':'tR',
          icon: '\ud83c\udff7\ufe0f',
          action: function(){ go('masters'); mTab='brands'; gSearchClear(); }
        });
      }
    });
  }

  // CUSTOMERS
  if (filter === 'all' || filter === 'customers') {
    DB.customers.forEach(function(cust) {
      var text=[cust.name,cust.firm,cust.city,cust.phone].filter(Boolean).join(' ');
      if (matchText(text)) {
        var qc=DB.quotes.filter(function(q){return q.customer===cust.name;}).length;
        results.push({
          type:'customer',id:cust.id,
          title:cust.name+(cust.firm?' — '+cust.firm:''),
          sub:(cust.city||'')+(cust.phone?' · '+cust.phone:'')+(qc?' · '+qc+' quote'+(qc!==1?'s':''):''),
          tag:'Customer',tagClass:'tB',
          icon:'',
          action:function(){go('customers');gSearchClear();}
        });
      }
    });
  }

  // ── PRICE ENTRIES ──
  if (filter === 'price') {
    var seen = {};
    Object.keys(DB.prices).forEach(function(key) {
      var parts = key.split('_');
      if (parts.length < 2) return;
      var bid = parts[0], pid = parts.slice(1).join('_');
      var b = gB(bid), p = gPr(pid);
      if (!b || !p) return;
      var text = [b.n, p.n, p.cat].join(' ');
      if (matchText(text) || !cleanQ) {
        results.push({
          type: 'price',
          title: p.n + ' \u2014 ' + b.n,
          sub: p.cat + ' \u00b7 Rate: \u20b9' + fmt(DB.prices[key]),
          tag: '\u20b9' + fmt(DB.prices[key]), tagClass: 'tT',
          icon: '\ud83d\udcb0',
          action: function(pf){ return function(){ pmFilter = pf; go('price'); gSearchClear(); }; }(p.n)
        });
      }
    });
  }

  return results.slice(0, 40);
}

// ── RENDER SEARCH PANEL ────────────────────────────────────────
function gSearchRender() {
  var panel = document.getElementById('osearchResults');
  if (!panel) return;
  if (!_gsQ) { panel.style.display='none'; return; }

  _gsResults = gSearch(_gsQ, _gsFilter);

  // Filter bar
  var filterBar = '<div class="gs-filter-bar">' +
    _gsFilters.map(function(f){
      var cnt = gSearch(_gsQ, f.k).length;
      return '<div class="gs-chip'+(f.k===_gsFilter?' gs-chip-on':'')+'" onclick="gSearchSetFilter(\''+f.k+'\')">'+
        f.icon+' '+f.label+' <span style="opacity:.7;font-size:10px">('+cnt+')</span>'+
      '</div>';
    }).join('') +
    // Conditional search hint
    '<div style="margin-left:auto;font-size:10.5px;color:var(--t3);padding:4px 6px;align-self:center">'+
      'Try: <b>status:won</b> &nbsp; <b>margin:&gt;20</b> &nbsp; <b>cat:DCDB</b>'+
    '</div>'+
  '</div>';

  if (!_gsResults.length) {
    panel.innerHTML = filterBar +
      '<div class="gs-empty">\ud83d\udd0d No results for <b>"'+esc(_gsQ)+'"</b><br>' +
      '<span style="font-size:11.5px;color:var(--t3);margin-top:4px;display:block">Try a different keyword or use conditions like <b>status:won</b></span></div>';
    panel.style.display = 'block'; return;
  }

  // Group by type
  var groups = {};
  var typeLabels = {quote:'\ud83d\udccb Quotes', bom:'\ud83d\udcd0 Templates', product:'\ud83d\uddc2\ufe0f Products', brand:'\ud83c\udff7\ufe0f Brands', price:'\ud83d\udcb0 Prices'};
  _gsResults.forEach(function(r){ if (!groups[r.type]) groups[r.type] = []; groups[r.type].push(r); });

  var html = filterBar;
  var itemIdx = 0;
  ['quote','bom','product','brand','price'].forEach(function(type) {
    if (!groups[type]) return;
    html += '<div class="gs-section">'+typeLabels[type]+' ('+groups[type].length+')</div>';
    groups[type].slice(0,8).forEach(function(r) {
      html += '<div class="gs-item" data-idx="'+itemIdx+'" onclick="gSearchGo('+itemIdx+')">'+
        '<div class="gs-ico">'+r.icon+'</div>'+
        '<div style="flex:1;min-width:0">'+
          '<div class="gs-main">'+esc(r.title)+'</div>'+
          '<div class="gs-sub">'+esc(r.sub)+'</div>'+
        '</div>'+
        (r.tag?'<div class="gs-tag '+(r.tagClass||'')+'">'+esc(r.tag)+'</div>':'')+
      '</div>';
      itemIdx++;
    });
  });

  panel.innerHTML = html;
  panel.style.display = 'block';
}

function gSearchGo(idx) {
  try { if (_gsResults[idx] && typeof _gsResults[idx].action==='function') _gsResults[idx].action(); }
  catch(e) { toast(' Error: '+e.message); }
}

// ── KEYBOARD SHORTCUT ─────────────────────────────────────────
document.addEventListener('keydown', function(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    openCmdPal(); return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
    e.preventDefault();
    var inp = document.getElementById('gsearch');
    if (inp) { inp.focus(); inp.select(); }
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (PAGE==='build') { saveQuoteNew(); }
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
    e.preventDefault();
    if (PAGE==='build') bldUndo();
    return;
  }
  if (((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z') || ((e.ctrlKey || e.metaKey) && e.key === 'y')) {
    e.preventDefault();
    if (PAGE==='build') bldRedo();
    return;
  }
  if (!e.ctrlKey && !e.metaKey && !e.altKey &&
      document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
    if (e.key==='d'||e.key==='D') { e.preventDefault(); go('dash'); return; }
    if (e.key==='n'||e.key==='N') { e.preventDefault(); newQuote(); return; }
    if (e.key==='q'||e.key==='Q') { e.preventDefault(); go('quotes'); return; }
    if (e.key==='p'||e.key==='P') { e.preventDefault(); go('price'); return; }
  }
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    e.preventDefault();
    var inp = document.getElementById('gsearch');
    if (inp) inp.focus();
  }
});

// ── FIX PRICE MATRIX FILTER (debounce, no full re-render) ─────
var _pmDebounce = null;
function pmFilterInput(val) {
  pmFilter = val;
  clearTimeout(_pmDebounce);
  _pmDebounce = setTimeout(function() { gPmRender(); }, 180);
}
function gPmRender() {
  // Re-render only the price table body, not the whole page
  var ab = aB();
  var cats = DB.products.reduce(function(acc,p){if(acc.indexOf(p.cat)<0)acc.push(p.cat);return acc;},[]);
  var filtered = DB.products.filter(function(p) {
    var lq = pmFilter.toLowerCase();
    if (!lq) return true;
    var text = (p.n + ' ' + p.cat + ' ' + (p.spec||'')).toLowerCase();
    return text.includes(lq);
  });
  if (pmBrand && typeof pmBrand === 'string' && ab.some(function(b){return b.id===pmBrand;})) { ab = ab.filter(function(b){ return b.id===pmBrand; }); } else if (pmBrand) { pmBrand = ''; }
  var tbody = document.getElementById('pm-tbody');
  if (!tbody) { go('price'); return; }
  tbody.innerHTML = filtered.map(function(p){
    return '<tr><td class="fw6 tx-sm">'+esc(p.n)+'</td><td class="tx-xs tx-m">'+esc(p.cat)+'</td><td class="tx-xs tx-m">'+esc(p.spec||'')+'</td>'+
      ab.map(function(b){
        var k = b.id+'_'+p.id;
        var v = DB.prices[k];
        return '<td style="text-align:right"><div class="pm-c">'+
          '<input type="number" value="'+(v||'')+'" placeholder="\u2014" min="0" class="pm-i" '+
          'onchange="setPrice(\''+b.id+'\',\''+p.id+'\',+this.value)" '+
          'onfocus="this.select()" style="text-align:right;width:75px">'+
          '</div></td>';
      }).join('')+
    '</tr>';
  }).join('');
}

/* ─── DATA PERSISTENCE ───────────────────────────────────── */
function persistDB() {
  try {
    var snap = {
      // Strip large base64 doc data before saving to ms_db (stored separately)
      customers: (DB.customers||[]).map(function(c){
        if (!c.documents || !c.documents.some(function(d){return d.data;})) return c;
        var slim=Object.assign({},c);
        slim.documents=c.documents.map(function(d){return Object.assign({},d,{data:d.data?'__docref__:'+d.type+':'+d.name:null});});
        return slim;
      }),
      quotes:      DB.quotes,
      invoices:    DB.invoices   || [],
      purchases:   DB.purchases  || [],
      prices:      DB.prices,
      activity:    (DB.activity  || []).slice(0, 100),
      customBoms:  DB.boms.filter(function(b){ return b.id && (b.id.indexOf('custom_')===0||b.id.indexOf('bom_')===0); }),
      product_cats: DB.product_cats || [],
      brands_custom: DB.brands.filter(function(b){return b.id&&b.id.indexOf('brand_')===0;}),
      pricelists: DB.pricelists || [],
      bomGroups:  DB.bomGroups  || []
    };
    localStorage.setItem(_ckey('db'), JSON.stringify(snap));
    // Store doc data separately (can exceed ms_db budget)
    try {
      var docStore = {};
      (DB.customers||[]).forEach(function(c){
        (c.documents||[]).forEach(function(d,i){ if(d.data) docStore[c.id+'_'+i]=d.data; });
      });
      localStorage.setItem('ms_docs', JSON.stringify(docStore));
    } catch(de) { /* doc storage full — ignore */ }
  } catch(e) {
    console.warn('persistDB failed:',e.message);
    if(e.name==='QuotaExceededError'||e.code===22){
      toast('\u26a0 Storage full! Data NOT saved. Export CSV now.',6000);
    } else { toast('\u26a0 Save failed: '+e.message,4000); }
  }
}
function restoreDB() {
  try { if (!window.localStorage) return; 
    var raw = localStorage.getItem(_ckey('db'));
    if (!raw) return;
    var snap = JSON.parse(raw);
    if (snap.customers  && snap.customers.length)  DB.customers  = snap.customers;
    if (snap.quotes     && snap.quotes.length)     DB.quotes     = snap.quotes;
    if (snap.invoices   && snap.invoices.length)   DB.invoices   = snap.invoices;
    if (snap.purchases  && snap.purchases.length)  DB.purchases  = snap.purchases;
    if (snap.activity   && snap.activity.length)   DB.activity   = snap.activity;
    if (snap.pricelists && snap.pricelists.length)  DB.pricelists = snap.pricelists;
    if (snap.bomGroups  && snap.bomGroups.length)   DB.bomGroups  = snap.bomGroups;
    // Restore doc data from separate key
    try {
      var docRaw = localStorage.getItem(_ckey('docs'));
      if (docRaw) {
        var docStore = JSON.parse(docRaw);
        (DB.customers||[]).forEach(function(c){
          (c.documents||[]).forEach(function(d,i){
            if (d.data && d.data.indexOf('__docref__:')=== 0) {
              d.data = docStore[c.id+'_'+i] || null;
            }
          });
        });
      }
    } catch(de) {}
    if (snap.prices)     Object.assign(DB.prices, snap.prices);
    if (snap.customBoms) snap.customBoms.forEach(function(b){
      if (b && b.id && !DB.boms.find(function(x){return x.id===b.id;})) {
        if (!b.items) b.items = [];
        DB.boms.push(b);
      }
    });
    if (snap.product_cats && snap.product_cats.length) DB.product_cats = snap.product_cats;
    if (snap.brands_custom && snap.brands_custom.length) {
      snap.brands_custom.forEach(function(cb){
        if (cb && cb.id && !DB.brands.find(function(b){ return b.id===cb.id; })) DB.brands.push(cb);
      });
    }
  } catch(e) { console.warn('restoreDB failed:', e.message); setTimeout(function(){toast('\u26a0 Could not load saved data: '+e.message,5000);},1000); }
}

// Safe init — works whether DOM is ready or not
/* ════════════════════════════════════════════════════
   UI DESIGN SYSTEM — shape / button / animation
════════════════════════════════════════════════════ */
function applyUIShape(shape) {
  var root = document.documentElement;
  if (shape === 'sharp') {
    root.style.setProperty('--ui-r',  '0px');
    root.style.setProperty('--ui-r2', '0px');
    root.style.setProperty('--ui-r3', '0px');
    root.style.setProperty('--ui-r4', '0px');
  } else if (shape === 'soft') {
    root.style.setProperty('--ui-r',  '4px');
    root.style.setProperty('--ui-r2', '8px');
    root.style.setProperty('--ui-r3', '10px');
    root.style.setProperty('--ui-r4', '14px');
  } else {
    root.style.setProperty('--ui-r',  '6px');
    root.style.setProperty('--ui-r2', '10px');
    root.style.setProperty('--ui-r3', '16px');
    root.style.setProperty('--ui-r4', '20px');
  }
  document.documentElement.dataset.shape = shape;
  CO.uiShape = shape;
  try { localStorage.setItem('ms_uishape', shape); } catch(e) {}
}
function applyBtnStyle(style) {
  document.documentElement.dataset.bstyle = style;
  CO.btnStyle = style;
  try { localStorage.setItem('ms_bstyle', style); } catch(e) {}
}
function applyAnimSpeed(speed) {
  document.documentElement.dataset.anim = speed;
  CO.animSpeed = speed;
  try { localStorage.setItem('ms_anim', speed); } catch(e) {}
}
function applyDensity(mode) {
  document.documentElement.dataset.density = mode||'comfortable';
  CO.density = mode||'comfortable';
  try { localStorage.setItem('ms_density', mode||'comfortable'); } catch(e) {}
}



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
function applyFontFamily(family) {
  var fonts={
    system:'-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,Helvetica,Arial,sans-serif',
    inter:'Inter,system-ui,-apple-system,sans-serif',
    roboto:'Roboto,system-ui,-apple-system,sans-serif',
    mono:'"SF Mono","Fira Code",Menlo,Consolas,monospace'
  };
  var f=fonts[family]||fonts.system;
  document.documentElement.style.setProperty('--ft',f);
  document.documentElement.style.setProperty('--font',f);
  CO.fontFamily=family;
  try{localStorage.setItem('ms_font',family);}catch(e){}
}

function loadUIPrefs() {
  try {
    var sh = localStorage.getItem('ms_uishape'); if (sh) applyUIShape(sh);
    var bs = localStorage.getItem('ms_bstyle');  if (bs) applyBtnStyle(bs);
    var an = localStorage.getItem('ms_anim');    if (an) applyAnimSpeed(an);
    var fn = localStorage.getItem('ms_font');    if (fn) applyFontFamily(fn);
    var bg = localStorage.getItem('ms_bg');      if (bg) applyBgType(bg);
    var sb = localStorage.getItem('ms_sidebar');   if (sb) applySidebarMode(sb);
    var sbg= localStorage.getItem('ms_sidebarbg'); if (sbg) applySidebarBg(sbg);
    var dn = localStorage.getItem('ms_density');   if (dn)  applyDensity(dn);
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
    var clk = isLast ? '' : (' onclick="go(\'' + h.page + '\')"');
    return sep + '<span class="' + cls + '"' + clk + '>' + esc(h.label) + '</span>';
  }).join('');
}


// ── SEED SAMPLE DATA if first run ─────────────────────────────────────────
function _seedSampleData() {
  if (DB.quotes && DB.quotes.length) return; // Already has data
  var today = typeof window._today === 'function' ? window._today() : new Date().toISOString().split('T')[0];
  // Sample customers
  if (!DB.customers || !DB.customers.length) {
    DB.customers = [
      {id:'1001',name:'Rajesh Patel',firm:'Patel Solar Systems',phone:'+91 98765 43210',email:'rajesh@patelsolar.com',city:'Ahmedabad',state:'Gujarat',gstin:'24AAAAA0000A1Z5',type:'Installer',rating:'A',createdAt:today},
      {id:'1002',name:'Suresh Shah',firm:'ShahTech Energies',phone:'+91 97654 32109',email:'suresh@shahtech.in',city:'Surat',state:'Gujarat',type:'EPC',rating:'B+',createdAt:today},
      {id:'1003',name:'Kiran Mehta',firm:'Mehta Renewables',phone:'+91 96543 21098',email:'kiran@mehtarenew.com',city:'Vadodara',state:'Gujarat',type:'Developer',rating:'A+',createdAt:today},
    ];
  }
  // Sample quotes
  DB.quotes = [
    {id:'2001',qno:'Q-001',customer:'Rajesh Patel',project:'25kW Rooftop Solar',site:'Ahmedabad',date:'2026-10-04',status:'won',cost:185000,sell:230000,final:230000,margin:24.3,gst:true,validity:'30 Days',savedAt:'2026-10-04',items:[],boms:[]},
    {id:'2002',qno:'Q-002',customer:'Suresh Shah',project:'50kW Ground Mount',site:'Surat',date:'2026-10-04',status:'sent',cost:320000,sell:400000,final:400000,margin:25,gst:true,validity:'30 Days',savedAt:'2026-10-04',items:[],boms:[]},
    {id:'2003',qno:'Q-003',customer:'Kiran Mehta',project:'10kW Rooftop',site:'Vadodara',date:'2026-10-04',status:'draft',cost:85000,sell:105000,final:105000,margin:23.5,gst:true,validity:'30 Days',savedAt:'2026-10-04',items:[],boms:[]},
    {id:'2004',qno:'Q-004',customer:'Rajesh Patel',project:'100kW Commercial',site:'Ahmedabad',date:'2026-10-04',status:'won',cost:750000,sell:950000,final:950000,margin:26.7,gst:true,validity:'30 Days',savedAt:'2026-10-04',items:[],boms:[]},
    {id:'2005',qno:'Q-005',customer:'Suresh Shah',project:'5kW Residential',site:'Surat',date:'2026-10-04',status:'lost',cost:42000,sell:52000,final:52000,margin:23.8,gst:true,validity:'30 Days',savedAt:'2026-10-04',items:[],boms:[]},
  ];
  // Sample invoices
  DB.invoices = [
    {id:'3001',no:'INV-001',qno:'Q-001',customer:'Rajesh Patel',title:'25kW Rooftop Solar',date:'2026-10-04',amount:230000,status:'paid',note:''},
    {id:'3002',no:'INV-002',qno:'Q-004',customer:'Rajesh Patel',title:'100kW Commercial',date:'2026-10-04',amount:950000,status:'pending',note:'50% advance pending'},
  ];
  // Sample purchases
  DB.purchases = [
    {id:'4001',qno:'Q-001',customer:'Rajesh Patel',date:'2026-10-04',items:[
      {pid:'mcb4p',bid:'thelex',n:'MCB 4P 32A',qty:2,pRate:1200},
      {pid:'spd',bid:'finder',n:'SPD 1000V',qty:1,pRate:3500},
    ]},
  ];
  persistDB();
}

function _initApp() {
  // Unlock Web Audio API on first user gesture (autoplay policy)
  function _sndUnlock() {
    if (!SND._unlock) { SND._unlock = true; SND._resume(); }
    document.removeEventListener('click',    _sndUnlock);
    document.removeEventListener('keydown',  _sndUnlock);
    document.removeEventListener('touchend', _sndUnlock);
  }
  document.addEventListener('click',    _sndUnlock, {once:true, passive:true});
  document.addEventListener('keydown',  _sndUnlock, {once:true, passive:true});
  document.addEventListener('touchend', _sndUnlock, {once:true, passive:true});
  _loadCompanies();
  _loadUsers();
  _loadSession();
  restorePrefs();
  loadUIPrefs();
  loadCoFromCompany(CURRENT_COMPANY_ID);
  restoreDB();
  _seedUid();
  if (!DB.activity) DB.activity = [];
  _seedSampleData();
  if (typeof _loadBookmarks==='function') _loadBookmarks();
  if (typeof _loadRecent==='function') _loadRecent();
  if (typeof _restoreSidebarState==='function') _restoreSidebarState();
  if (typeof loadCustomThemes==='function') loadCustomThemes();
  newQuote();
  if (!CURRENT_USER) { showLoginScreen(); } else { go('dash'); }
  _updateHeaderCompany();
  setTimeout(checkDraftRestore, 800);
  setInterval(autoSaveSchedule, (CO.autoSaveInt||90)*1000); // autosave every 90s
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
     ['Step 3','Set BOM qty, margin %, freight, GST'],['Step 4','Review, save, print proforma invoice']]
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
      '<span style="background:rgba(255,255,255,.2);width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:var(--s0);flex-shrink:0">' + num + '</span>' +
      '<span style="font-size:14px">' + ico + '</span>' +
      '<span style="font-weight:800;font-size:14px;color:var(--s0)">' + title + '</span>' +
    '</div>' +
    '<div style="padding:12px 16px">' +
      '<p style="font-size:13px;color:var(--t0);margin-bottom:10px;line-height:1.65">' + desc + '</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
        rows.map(function(r){
          return '<div style="display:flex;align-items:flex-start;gap:6px;font-size:12px">' +
            '<span style="color:var(--A);font-weight:800;min-width:64px;flex-shrink:0">' + r[0] + '</span>' +
            '<span style="color:var(--t2)">' + r[1] + '</span></div>';
        }).join('') +
      '</div>' +
    '</div>' +
  '</div>';
}

/* ── Keyboard Shortcuts ─────────────────────────────────────── */
function showKeyboardShortcuts() {
  var shortcuts = [
    ['Ctrl + K', 'Open global search'],
    ['/', 'Focus search (when not in input)'],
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
        '<span style="font-size:13px;color:var(--t1)">' + s[1] + '</span>' +
        '<kbd style="background:var(--s0);border:1.5px solid var(--bdr);border-radius:5px;padding:4px 11px;font-size:12px;font-family:monospace;font-weight:800;color:var(--t0);box-shadow:0 2px 0 var(--bdr2)">' + s[0] + '</kbd>' +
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
      [' Wizard',       ['Multi-BOM quotation','Per-BOM brand select','Qty × Margin = total','Print proforma invoice']],
      [' Price Matrix', ['Product × Brand rates','Live filter','Auto-saves to browser','Priced brands ✓ shown']],
      [' Quotes',       ['Draft\u2192Won\u2192Invoice','Text + status filter','Print proforma','Generate purchase list']],
      [' Masters',      ['Brands & products','BOM template builder','Category management','Clone & edit templates']],
      [' Company',      ['Logo upload + resize','GSTIN & bank details','Default quote terms','Saved to browser']],
    ].map(function(s){
      return '<div style="background:var(--s1);border:1.5px solid var(--bdr);border-radius:9px;padding:12px 14px">' +
        '<div style="font-size:13px;font-weight:900;color:var(--t0);margin-bottom:8px">' + s[0] + '</div>' +
        '<ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px">' +
        s[1].map(function(item){
          return '<li style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--t2)">' +
            '<span style="color:var(--A);font-size:8px">\u25C6</span>' + item + '</li>';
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

/* ── 1. CUSTOMER DATABASE ─────────────────────────────────── */
function rCustomers() {
  var _cs = (typeof custSearch!=='undefined') ? custSearch : '';
  var _ct = (typeof custTypeFilter!=='undefined') ? custTypeFilter : '';
  var _csort = (typeof custSort!=='undefined') ? custSort : 'name';
  var _csortD = (typeof custSortDir!=='undefined') ? custSortDir : 1;

  var total = DB.customers.length;
  var installers = DB.customers.filter(function(c){return c.type==='Installer';}).length;
  var withDocs   = DB.customers.filter(function(c){return (c.documents||[]).length>0;}).length;
  var withPl     = DB.customers.filter(function(c){
    return DB.pricelists.some(function(pl){return pl.assignedTo===c.id;});
  }).length;

  /* KPIs */
  var kpiRow = '<div class="kpi-row-4">'+
    ['<div class="kpi" onclick="custTypeFilter=\'\';go(\'customers\')"><div class="kpi-l">All Customers</div><div class="kpi-v">'+total+'</div></div>',
     '<div class="kpi" onclick="custTypeFilter=\'Installer\';go(\'customers\')"><div class="kpi-l">Installers</div><div class="kpi-v tT">'+installers+'</div></div>',
     '<div class="kpi"><div class="kpi-l">With Documents</div><div class="kpi-v tB">'+withDocs+'</div></div>',
     '<div class="kpi hl"><div class="kpi-l">With Pricelist</div><div class="kpi-v">'+withPl+'</div></div>'
    ].join('')+'</div>';

  /* Active filter pills */
  var afs = [];
  if (_ct) afs.push({label:'Type: '+_ct, remove:"custTypeFilter='';go('customers')"});
  if (_cs)  afs.push({label:'Search: '+_cs, remove:"custSearch='';go('customers')"});

  var searchBar = _osbHtml({
    id:'cust-osb', val:_cs, placeholder:'Search name, firm, phone, city, GSTIN…',
    onInput:"custSearch=this.value;go('customers')",
    onClear:"custSearch='';go('customers')",
    activeFilters:afs,
    filters:[
      {label:'Installers', action:"custTypeFilter='Installer';go('customers')", active:_ct==='Installer'},
      {label:'Dealers',    action:"custTypeFilter='Dealer';go('customers')",    active:_ct==='Dealer'},
      {label:'Direct',     action:"custTypeFilter='Direct';go('customers')",    active:_ct==='Direct'},
      {label:'With Documents', action:"custTypeFilter='_docs';go('customers')", active:_ct==='_docs'},
      {label:'With Pricelist', action:"custTypeFilter='_pl';go('customers')",   active:_ct==='_pl'},
    ],
    groupBys:[],
    sortBys:[
      {label:'Name A→Z',      action:"custSort='name';custSortDir=1;go('customers')",    active:_csort==='name', dir:'asc'},
      {label:'Name Z→A',      action:"custSort='name';custSortDir=-1;go('customers')",   active:_csort==='name'&&_csortD===-1, dir:'desc'},
      {label:'City',          action:"custSort='city';custSortDir=1;go('customers')",    active:_csort==='city'},
      {label:'Rating ↓',      action:"custSort='rating';custSortDir=-1;go('customers')", active:_csort==='rating'},
      {label:'Recent First',  action:"custSort='id';custSortDir=-1;go('customers')",     active:_csort==='id'},
    ]
  });

  /* Filter & sort */
  var list = DB.customers.filter(function(c){
    if (_cs && !(c.name+' '+(c.firm||'')+' '+(c.phone||'')+' '+(c.city||'')+' '+(c.gstin||'')+' '+(c.type||'')).toLowerCase().includes(_cs.toLowerCase())) return false;
    if (_ct==='Installer') return c.type==='Installer';
    if (_ct==='Dealer')    return c.type==='Dealer';
    if (_ct==='Direct')    return c.type==='Direct';
    if (_ct==='_docs')     return (c.documents||[]).length>0;
    if (_ct==='_pl')       return DB.pricelists.some(function(pl){return pl.assignedTo===c.id;});
    return true;
  }).sort(function(a,b){
    var av=a[_csort]||'', bv=b[_csort]||'';
    return _csortD*(av<bv?-1:av>bv?1:0);
  });

  /* Table */
  var tableRows = list.length ? list.map(function(c){
    var qcnt   = DB.quotes.filter(function(q){return q.customer===c.name;}).length;
    var docCnt = (c.documents||[]).length;
    var stars  = '★'.repeat(+(c.rating||3))+'☆'.repeat(5-+(c.rating||3));
    var typeTag = c.type ? '<span class="badge badge-info" style="font-size:10px">'+esc(c.type)+'</span>' : '';
    return '<tr onclick="openEditCustomer(\''+c.id+'\')" style="cursor:pointer">'+
      '<td><div class="cust-name">'+esc(c.name)+'</div>'+
           '<div class="cust-firm">'+(c.firm?esc(c.firm):'')+'</div>'+
           (typeTag?'<div style="margin-top:3px">'+typeTag+'</div>':'')+
      '</td>'+
      '<td class="cust-phone">'+(c.phone?esc(c.phone):'<span class="tx-m">—</span>')+'</td>'+
      '<td class="cust-meta">'+(c.city?esc(c.city)+(c.state?', '+esc(c.state):''):'<span class="tx-m">—</span>')+'</td>'+
      '<td class="td-num" style="font-size:11.5px">'+(c.gstin?'<span class="mono tx-sm">'+esc(c.gstin)+'</span>':'<span class="tx-m">—</span>')+'</td>'+
      '<td class="td-c"><span style="color:var(--warn);letter-spacing:-1px;font-size:11px">'+stars+'</span></td>'+
      '<td class="td-c"><span class="badge '+(qcnt>0?'badge-A':'badge-neu')+'">'+qcnt+'</span></td>'+
      '<td class="td-c">'+(docCnt>0?'<span class="badge badge-info">'+docCnt+'</span>':'<span class="tx-m">—</span>')+'</td>'+
      '<td class="td-actions">'+
        '<button class="xs bG" onclick="event.stopPropagation();openEditCustomer(\''+c.id+'\')">Edit</button> '+
        '<button class="xs bR" onclick="event.stopPropagation();deleteCustomer(\''+c.id+'\')">Del</button>'+
      '</td>'+
    '</tr>';
  }).join('') :
  '<tr><td colspan="8" class="empty" style="padding:32px"><div class="empty-ico">👤</div><div class="empty-title">'+(_cs||_ct?'No matching customers':'No customers yet')+'</div>'+(_cs||_ct?'<button class="sm bG mt2" onclick="custSearch=\'\';custTypeFilter=\'\';go(\'customers\')">Clear filters</button>':'<button class="bA mt2" onclick="openAddCustomer()">+ Add First Customer</button>')+'</td></tr>';

  var toolbar = '<div class="list-toolbar">'+searchBar+
    '<div class="filter-col">'+
      '<select class="finp" style="width:auto" onchange="custTypeFilter=this.value;go(\'customers\')" title="Filter by type">'+
        ['','Installer','Dealer','Direct','EPC','Other'].map(function(t){
          return '<option value="'+t+'"'+(_ct===t?' selected':'')+'>'+( t||'All Types')+'</option>';
        }).join('')+
      '</select>'+
      '<button class="sm bA" onclick="openAddCustomer()">+ Add Customer</button>'+
      '<button class="sm" onclick="exportCustomersCSV()" title="Export CSV"><svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14l6 4 6-4M4 10l6 4 6-4M10 2v8"/></svg> CSV</button>'+
    '</div>'+
    '<span class="list-count">'+list.length+(list.length!==total?' of '+total:'')+' customers</span>'+
  '</div>';

  return '<div class="mod-wrap">'+kpiRow+toolbar+
    '<div class="card" style="overflow:hidden"><div class="tbl-scroll">'+
      '<table class="mod-table">'+
        '<thead><tr>'+
          '<th>Name / Firm</th><th>Phone</th><th>City / State</th>'+
          '<th>GSTIN</th><th class="td-c">Rating</th><th class="td-c">Quotes</th><th class="td-c">Docs</th>'+
          '<th style="width:130px">Actions</th>'+
        '</tr></thead>'+
        '<tbody>'+tableRows+'</tbody>'+
      '</table>'+
    '</div></div></div>';
}


function renderCustomerList(q) {
  var list = DB.customers;
  if (q) list = list.filter(function(c){
    return (c.name+' '+(c.firm||'')+' '+c.phone+' '+(c.phone2||'')+' '+c.email+' '+c.gstin+' '+c.city+' '+(c.state||'')+' '+(c.type||'')+' '+(c.tags||[]).join(' ')).toLowerCase().includes(q.toLowerCase());
  });
  if (!list.length) return '<div class="card p4" style="text-align:center;color:var(--t3)">'+
    '<div style="font-size:32px;margin-bottom:8px"></div>No customers yet. Add one to auto-fill quotes.</div>';
  return '<div class="card" style="overflow:hidden"><table class="mod-table">'+
    '<thead><tr><th>Name / Firm</th><th>Type</th><th>Phone</th><th>City / State</th><th>GSTIN</th><th>Rating</th><th style="width:140px">Actions</th></tr></thead>'+
    '<tbody class="hov">'+
    list.map(function(c){
      var qcount = DB.quotes.filter(function(q){return q.customer===c.name;}).length;
      var docCnt = (c.documents||[]).length;
      var tagBadges = (c.tags||[]).slice(0,3).map(function(t){
        return '<span class="tag tP" style="font-size:9px;padding:1px 5px">'+esc(t)+'</span>';
      }).join(' ');
      return '<tr onclick="openEditCustomer(\''+c.id+'\')" style="cursor:pointer">'+
        '<td><div class="fw7">'+esc(c.name)+'</div>'+
          (c.firm?'<div class="tx-xs tx-m">'+esc(c.firm)+'</div>':'')+
          (tagBadges?'<div style="margin-top:3px">'+tagBadges+'</div>':'')+
        '</td>'+
        '<td>'+(c.type?'<span class="tag tB" style="font-size:9px">'+esc(c.type)+'</span>':'—')+'</td>'+
        '<td class="tx-sm">'+esc(c.phone||'—')+(c.phone2?'<div class="tx-xs tx-m">'+esc(c.phone2)+'</div>':'')+'</td>'+
        '<td class="tx-sm">'+esc(c.city||'—')+(c.state?'<div class="tx-xs tx-m">'+esc(c.state)+'</div>':'')+'</td>'+
        '<td class="tx-xs mono">'+esc(c.gstin||'—')+'</td>'+
        '<td>'+(c.rating?'<span class="tag tT">'+esc(c.rating)+'</span>':'—')+'</td>'+
        '<td><div class="flex g1" style="flex-wrap:wrap">'+
          '<button class="xs bT" onclick="useCustomer(\''+c.id+'\')">+Q</button>'+
          (qcount?'<span class="tag tA" style="font-size:10px;padding:1px 5px;cursor:pointer" onclick="qFilter=\'all\';qSearch=\''+esc(c.name)+'\';go(\'quotes\')">'+qcount+' Q</span>':'')+
          (docCnt?'<span class="tag tP" style="font-size:10px;padding:1px 5px;cursor:pointer" onclick="editCustomer(\''+c.id+'\')">'+docCnt+' doc'+(docCnt>1?'s':'')+'</span>':'')+
          '<button class="xs" onclick="editCustomer(\''+c.id+'\')">&#x270F;</button>'+
          '<button class="xs bR" onclick="delCustomer(\''+c.id+'\')">&#xd7;</button>'+
        '</div></td>'+
      '</tr>';
    })
.join('') +
    '</tbody></table></div>';
}

function filterCustomers(q) {
  var el = document.getElementById('cust-list');
  if (el) el.innerHTML = renderCustomerList(q);
}

function saveCustomer(id) {
  var c = DB.customers && DB.customers.find(function(x){ return x.id==id; });
  if (c) { persistDB(); toast('✓ Customer saved'); }
}

function openEditCustomer(id) {
  var c = DB.customers.find(function(x){return x.id==id;}); 
  if (!c) return;
  openMo('Edit Customer — ' + esc(c.name),
    '<div class="fm-row"><div>'+
    '<label class="fm-label">Name<span class="fm-req">*</span></label>'+
    '<input class="finp" id="ec-name" value="'+esc(c.name||'')+'" placeholder="Full name">'+
    '</div><div>'+
    '<label class="fm-label">Firm / Company</label>'+
    '<input class="finp" id="ec-firm" value="'+esc(c.firm||'')+'" placeholder="Company name">'+
    '</div></div>'+
    '<div class="fm-row"><div>'+
    '<label class="fm-label">Phone</label>'+
    '<input class="finp" id="ec-phone" value="'+esc(c.phone||'')+'" placeholder="+91 00000 00000">'+
    '</div><div>'+
    '<label class="fm-label">Email</label>'+
    '<input class="finp" id="ec-email" value="'+esc(c.email||'')+'" placeholder="email@example.com">'+
    '</div></div>'+
    '<div class="fm-row"><div>'+
    '<label class="fm-label">City</label>'+
    '<input class="finp" id="ec-city" value="'+esc(c.city||'')+'">'+
    '</div><div>'+
    '<label class="fm-label">State</label>'+
    '<input class="finp" id="ec-state" value="'+esc(c.state||'')+'">'+
    '</div><div>'+
    '<label class="fm-label">Type</label>'+
    '<select class="finp" id="ec-type">'+
    ['Installer','EPC','Developer','End User','Dealer','Other'].map(function(t){return '<option'+(c.type===t?' selected':'')+'>'+t+'</option>';}).join('')+
    '</select>'+
    '</div></div>'+
    '<div class="fm-row"><div>'+
    '<label class="fm-label">GSTIN</label>'+
    '<input class="finp" id="ec-gstin" value="'+esc(c.gstin||'')+'" placeholder="24AAAAA0000A1Z5">'+
    '</div><div>'+
    '<label class="fm-label">Rating</label>'+
    '<select class="finp" id="ec-rating">'+
    ['A+','A','B+','B','C'].map(function(r){return '<option'+(c.rating===r?' selected':'')+'>'+r+'</option>';}).join('')+
    '</select>'+
    '</div></div>'+
    '<textarea class="finp" id="ec-note" rows="2" placeholder="Notes…" style="resize:vertical">'+esc(c.note||'')+'</textarea>',
    function() {
      var name = (document.getElementById('ec-name')||{}).value||'';
      if (!name.trim()) { toast('Name required'); return; }
      c.name    = name.trim();
      c.firm    = (document.getElementById('ec-firm')||{}).value||'';
      c.phone   = (document.getElementById('ec-phone')||{}).value||'';
      c.email   = (document.getElementById('ec-email')||{}).value||'';
      c.city    = (document.getElementById('ec-city')||{}).value||'';
      c.state   = (document.getElementById('ec-state')||{}).value||'';
      c.gstin   = (document.getElementById('ec-gstin')||{}).value||'';
      c.type    = (document.getElementById('ec-type')||{}).value||'';
      c.rating  = (document.getElementById('ec-rating')||{}).value||'';
      c.note    = (document.getElementById('ec-note')||{}).value||'';
      persistDB(); closeMo(); toast('Customer updated'); go('customers');
    }, 'Save Changes'
  );
}

function openAddCustomer(prefill) {
  var c = prefill || {id:'',name:'',firm:'',phone:'',email:'',city:'',address:'',gstin:''};
  var isEdit = !!c.id;
  var _tab = 0;
  // Tab renderer
  function _moTabs(active) {
    var tabs = ['General','Business','Documents','Pricelist'];
    return '<div class="mo-tabs">' +
      tabs.map(function(t,i){
        return '<button class="mo-tab'+(i===active?' on':'')+'" onclick="window._cTab='+i+';window._rerenderCustMo&&window._rerenderCustMo()">'+t+'</button>';
      }).join('') +
    '</div>';
  }
  function _buildBody(tab) {
    var stateOpts = [''].concat(ML.indiaStates).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.state===s?' selected':'')+'>'+esc(s||'Select state...')+'</option>';
    }).join('');
    var custTypeOpts = [''].concat(ML.customerTypes).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.type===s?' selected':'')+'>'+esc(s||'Select type...')+'</option>';
    }).join('');
    var industryOpts = [''].concat(ML.industries).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.industry===s?' selected':'')+'>'+esc(s||'Select industry...')+'</option>';
    }).join('');
    var payTermOpts = [''].concat(ML.paymentTerms).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.payTerms===s?' selected':'')+'>'+esc(s||'Select terms...')+'</option>';
    }).join('');
    var gstTypeOpts = [''].concat(ML.gstTypes).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.gstType===s?' selected':'')+'>'+esc(s||'Select GST type...')+'</option>';
    }).join('');
    var ratingOpts = [''].concat(ML.ratings).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.rating===s?' selected':'')+'>'+esc(s||'No rating')+'</option>';
    }).join('');
    var priorityOpts = [''].concat(ML.priorities).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.priority===s?' selected':'')+'>'+esc(s||'Select...')+'</option>';
    }).join('');
    var sourceOpts = [''].concat(ML.leadSources).map(function(s){
      return '<option value="'+esc(s)+'"'+(c.source===s?' selected':'')+'>'+esc(s||'Select source...')+'</option>';
    }).join('');
    var doctypeOpts = ML.docTypes.map(function(s){
      return '<option value="'+esc(s)+'">'+esc(s)+'</option>';
    }).join('');

    if (tab === 0) { // General
      return '<div class="mo-section">' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83D\uDC64</span><span class="mo-section-title">Contact Information</span></div>' +
        '<div class="mo-field-group">' +
          '<div class="mo-field-row"><span class="mo-field-lbl req">Contact Name</span><div class="mo-field-val"><input id="c-name" value="'+esc(c.name||'')+'" placeholder="Rajesh Patel"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Firm / Company</span><div class="mo-field-val"><input id="c-firm" value="'+esc(c.firm||'')+'" placeholder="Solar Systems Pvt Ltd"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl req">Mobile</span><div class="mo-field-val"><input id="c-phone" value="'+esc(c.phone||'')+'" placeholder="+91 98765 43210"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Alternate Phone</span><div class="mo-field-val"><input id="c-phone2" value="'+esc(c.phone2||'')+'" placeholder="+91 98765 43211"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Email</span><div class="mo-field-val"><input type="email" id="c-email" value="'+esc(c.email||'')+'" placeholder="rajesh@example.com"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Website</span><div class="mo-field-val"><input id="c-web" value="'+esc(c.website||'')+'" placeholder="www.example.com"></div></div>' +
        '</div>' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83D\uDCCD</span><span class="mo-section-title">Address</span></div>' +
        '<div class="mo-field-group">' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Address</span><div class="mo-field-val"><textarea id="c-addr" rows="2" style="resize:vertical">'+esc(c.address||'')+'</textarea></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">City</span><div class="mo-field-val"><input id="c-city" value="'+esc(c.city||'')+'" placeholder="Ahmedabad"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">State</span><div class="mo-field-val"><select id="c-state">'+stateOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">PIN Code</span><div class="mo-field-val"><input id="c-pin" value="'+esc(c.pin||'')+'" placeholder="380015" maxlength="6"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Country</span><div class="mo-field-val"><input id="c-country" value="'+(esc(c.country||'India'))+'"></div></div>' +
        '</div>' +
      '</div>';
    }
    if (tab === 1) { // Business
      return '<div class="mo-section">' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83C\uDFE2</span><span class="mo-section-title">Business Details</span></div>' +
        '<div class="mo-field-group">' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Customer Type</span><div class="mo-field-val"><select id="c-type">'+custTypeOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Industry</span><div class="mo-field-val"><select id="c-industry">'+industryOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">GSTIN</span><div class="mo-field-val"><input id="c-gstin" value="'+esc(c.gstin||'')+'" placeholder="24AAAAA0000A1Z5" maxlength="15"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">GST Type</span><div class="mo-field-val"><select id="c-gsttype">'+gstTypeOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">PAN</span><div class="mo-field-val"><input id="c-pan" value="'+esc(c.pan||'')+'" placeholder="AAAAA9999A" maxlength="10"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Payment Terms</span><div class="mo-field-val"><select id="c-terms">'+payTermOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Credit Limit (\u20b9)</span><div class="mo-field-val"><input type="number" id="c-credit" value="'+(c.creditLimit||'')+'" placeholder="100000" min="0"></div></div>' +
        '</div>' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\u2605</span><span class="mo-section-title">CRM</span></div>' +
        '<div class="mo-field-group">' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Rating</span><div class="mo-field-val"><select id="c-rating">'+ratingOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Priority</span><div class="mo-field-val"><select id="c-priority">'+priorityOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Lead Source</span><div class="mo-field-val"><select id="c-source">'+sourceOpts+'</select></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Tags</span><div class="mo-field-val"><input id="c-tags" value="'+esc((c.tags||[]).join(','))+'" placeholder="installer, ahmedabad, tier1"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Salesperson</span><div class="mo-field-val"><input id="c-sales" value="'+esc(c.salesperson||'')+'" placeholder="Sanket / Mehul"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><div class="mo-field-val"><textarea id="c-notes" rows="2" style="resize:vertical">'+esc(c.notes||'')+'</textarea></div></div>' +
        '</div>' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83C\uDFE6</span><span class="mo-section-title">Bank Details</span></div>' +
        '<div class="mo-field-group">' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Account No.</span><div class="mo-field-val"><input id="c-bank" value="'+esc(c.bank||'')+'" placeholder="Account number"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">IFSC</span><div class="mo-field-val"><input id="c-ifsc" value="'+esc(c.ifsc||'')+'" placeholder="SBIN0001234"></div></div>' +
          '<div class="mo-field-row"><span class="mo-field-lbl">Bank Name</span><div class="mo-field-val"><input id="c-bankname" value="'+esc(c.bankName||'')+'" placeholder="SBI / HDFC / ICICI"></div></div>' +
        '</div>' +
      '</div>';
    }
    if (tab === 2) { // Documents
      var docs = c.documents || [];
      var docRows = docs.length ? docs.map(function(d,i){
        return '<div class="doc-item">' +
          '<span class="doc-item-ico">'+_docIcon(d.type)+'</span>' +
          '<div class="doc-item-info">' +
            '<div class="doc-item-name">'+esc(d.name)+'</div>' +
            '<div class="doc-item-meta">'+esc(d.type)+' · Added '+d.added+'</div>' +
          '</div>' +
          '<div style="display:flex;gap:6px">' +
            (d.data ? '<button class="xs bT" onclick="_custDocView('+JSON.stringify(c.id||'__new__')+','+i+')">\uD83D\uDC41 View</button>' : '') +
            '<button class="xs bR" onclick="_custDocDel('+i+')">Del</button>' +
          '</div>' +
        '</div>';
      }).join('') :
        '<div style="text-align:center;padding:24px;color:var(--t3)"><div style="font-size:28px;margin-bottom:8px">\uD83D\uDCC2</div><div>No documents attached yet</div></div>';
      return '<div class="mo-section">' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83D\uDCC1</span><span class="mo-section-title">Customer Documents</span></div>' +
        '<div class="mo-field-group" id="doc-list">'+docRows+'</div>' +
        '<div style="background:var(--s1);border:1px solid var(--bd2);border-radius:12px;padding:14px">' +
          '<div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px">Attach New Document</div>' +
          '<div class="mo-field-row" style="border:none;padding:0;margin-bottom:8px"><span class="mo-field-lbl">Document Type</span><div class="mo-field-val"><select id="doc-type">'+doctypeOpts+'</select></div></div>' +
          '<div class="mo-field-row" style="border:none;padding:0;margin-bottom:8px"><span class="mo-field-lbl">Document Name</span><div class="mo-field-val"><input id="doc-name" placeholder="e.g. GST Certificate 2024-25"></div></div>' +
          '<div class="mo-field-row" style="border:none;padding:0;margin-bottom:10px"><span class="mo-field-lbl">Upload File</span><div class="mo-field-val"><input type="file" id="doc-file" accept=".pdf,.jpg,.jpeg,.png" style="font-size:12px"></div></div>' +
          '<button class="sm bA" style="width:100%" onclick="_custDocAdd()">+ Attach Document</button>' +
        '</div>' +
      '</div>';
    }
    if (tab === 3) { // Pricelist
      var custPls = DB.pricelists.filter(function(pl){return pl.assignedTo===c.id;});
      var allPls  = DB.pricelists.filter(function(pl){return !pl.assignedTo;});
      return '<div class="mo-section">' +
        '<div class="mo-section-hdr"><span class="mo-section-ico">\uD83D\uDCB0</span><span class="mo-section-title">Assigned Pricelists</span></div>' +
        (custPls.length ? custPls.map(function(pl){
          return '<div class="mo-field-group">' +
            '<div class="mo-field-row"><span class="mo-field-lbl">Name</span><span class="fw6">'+esc(pl.name)+'</span></div>' +
            '<div class="mo-field-row"><span class="mo-field-lbl">Type</span><span class="tag tA">'+esc(pl.type||'Standard')+'</span></div>' +
            '<div class="mo-field-row"><span class="mo-field-lbl">Prices</span><span>'+Object.keys(pl.prices).length+'</span></div>' +
            '<div class="mo-field-row" style="justify-content:flex-end">' +
              '<button class="xs bR" onclick="_custUnassignPl(\''+pl.id+'\')">Unassign</button>' +
              '<button class="xs bT" onclick="exportTplCSV(\''+pl.id+'\')" style="margin-left:5px">\u2B07 Export</button>' +
            '</div>' +
          '</div>';
        }).join('') : '<div style="color:var(--t3);font-size:12px;padding:10px 0">No pricelists assigned.</div>') +
        '<div class="mo-section-hdr" style="margin-top:14px"><span class="mo-section-ico">+</span><span class="mo-section-title">Assign Existing Pricelist</span></div>' +
        (allPls.length ?
          '<div class="mo-field-group">' +
            '<div class="mo-field-row"><span class="mo-field-lbl">Pricelist</span><div class="mo-field-val"><select id="c-pl-assign"><option value="">Select...</option>'+allPls.map(function(pl){return '<option value="'+pl.id+'">'+esc(pl.name)+'</option>';}).join('')+'</select></div></div>' +
            '<div class="mo-field-row" style="justify-content:flex-end"><button class="sm bA" onclick="_custAssignPl()">Assign</button></div>' +
          '</div>'
        : '<div style="color:var(--t3);font-size:12px;padding:10px 0">No unassigned pricelists available. <button class="xs bT" onclick="closeMo();savePricelistTpl()">+ Create New</button></div>') +
        '<div class="mo-section-hdr" style="margin-top:14px"><span class="mo-section-ico">\uD83D\uDC64</span><span class="mo-section-title">Generate Customer Pricelist</span></div>' +
        '<div style="margin-top:8px"><button class="sm bG" style="width:100%" onclick="closeMo();openCustomerPricelist()">Generate & Export Customer Pricelist (CSV)</button></div>' +
      '</div>';
    }
    return '';
  }

  // Temporary state during modal
  window._cTab = 0;
  window._cDocs = JSON.parse(JSON.stringify(c.documents || []));

  window._rerenderCustMo = function() {
    var mb = document.getElementById('mo-b');
    if (mb) mb.innerHTML = _moTabs(_cTab) + _buildBody(_cTab);
  };
  window._docIcon = function(type) {
    var m = {'GST Certificate':'\uD83D\uDCDC','PAN Card':'\uD83D\uDCCB','Trade License':'\uD83C\uDFF7','Bank Statement':'\uD83C\uDFE6'};
    return m[type] || '\uD83D\uDCC4';
  };
  window._custDocAdd = function() {
    var type = (document.getElementById('doc-type')||{value:''}).value;
    var name = ((document.getElementById('doc-name')||{value:''}).value||'').trim() || type;
    var fileEl = document.getElementById('doc-file');
    var file = fileEl && fileEl.files && fileEl.files[0];
    if (!type) { toast('\u26a0 Select document type'); return; }
    if (file) {
      if (file.size > 512*1024) {
        toast('\u26a0 Max 512KB per doc. Compress the file and retry.', 4000, 'error');
        return;
      }
      var reader = new FileReader();
      reader.onload = function(e) {
        _cDocs.push({type:type,name:name,added:today(),data:e.target.result,size:file.size,mime:file.type});
        _rerenderCustMo();
        toast('\u2713 Attached: '+name+' ('+Math.round(file.size/1024)+'KB)');
      };
      reader.readAsDataURL(file);
    } else {
      _cDocs.push({type:type,name:name,added:today(),data:null});
      _rerenderCustMo();
      toast('\u2713 Document noted (no file)');
    }
  };
  window._custDocDel = function(idx) {
    _cDocs.splice(idx,1);
    _rerenderCustMo();
  };
  window._custDocView = function(cid,idx) {
    var doc = _cDocs[idx]; if(!doc||!doc.data) return;
    var w=window.open('','_blank');
    if(w){
      if(doc.mime&&doc.mime.startsWith('image')){
        w.document.write('<html><body style="margin:0;background:#000"><img src="'+doc.data+'" style="max-width:100%;display:block;margin:auto"></body></html>');
      } else {
        w.document.write('<html><body style="margin:0"><iframe src="'+doc.data+'" style="width:100%;height:100vh;border:none"></iframe></body></html>');
      }
      w.document.close();
    }
  };
  window._custAssignPl = function() {
    var sel = document.getElementById('c-pl-assign');
    if (!sel||!sel.value) { toast('\u26a0 Select a pricelist'); return; }
    var pl = DB.pricelists.find(function(p){return p.id===sel.value;});
    if (pl && c.id) { pl.assignedTo = c.id; persistDB(); _rerenderCustMo(); toast('\u2713 Pricelist assigned'); }
  };
  window._custUnassignPl = function(plId) {
    var pl = DB.pricelists.find(function(p){return p.id===plId;});
    if (pl) { delete pl.assignedTo; persistDB(); _rerenderCustMo(); toast('\u2713 Unassigned'); }
  };

  openMo(isEdit ? 'Edit Customer' : '+ New Customer',
    _moTabs(0) + _buildBody(0),
    function() {
      var name = (document.getElementById('c-name')||{value:''}).value.trim();
      if (!name) { toast('\u26a0 Name required'); return; }
      var obj = {
        id: c.id || uid(), name: name,
        firm:       (document.getElementById('c-firm')||{value:''}).value.trim(),
        phone:      (document.getElementById('c-phone')||{value:''}).value.trim(),
        phone2:     (document.getElementById('c-phone2')||{value:''}).value.trim(),
        email:      (document.getElementById('c-email')||{value:''}).value.trim(),
        website:    (document.getElementById('c-web')||{value:''}).value.trim(),
        address:    (document.getElementById('c-addr')||{value:''}).value.trim(),
        city:       (document.getElementById('c-city')||{value:''}).value.trim(),
        state:      (document.getElementById('c-state')||{value:''}).value,
        pin:        (document.getElementById('c-pin')||{value:''}).value.trim(),
        country:    (document.getElementById('c-country')||{value:'India'}).value.trim()||'India',
        gstin:      (document.getElementById('c-gstin')||{value:''}).value.trim(),
        gstType:    (document.getElementById('c-gsttype')||{value:''}).value,
        pan:        (document.getElementById('c-pan')||{value:''}).value.trim(),
        type:       (document.getElementById('c-type')||{value:''}).value,
        industry:   (document.getElementById('c-industry')||{value:''}).value,
        payTerms:   (document.getElementById('c-terms')||{value:''}).value,
        creditLimit:(document.getElementById('c-credit')||{value:''}).value,
        rating:     (document.getElementById('c-rating')||{value:''}).value,
        priority:   (document.getElementById('c-priority')||{value:''}).value,
        source:     (document.getElementById('c-source')||{value:''}).value,
        tags:       (document.getElementById('c-tags')||{value:''}).value.split(',').map(function(t){return t.trim();}).filter(Boolean),
        salesperson:(document.getElementById('c-sales')||{value:''}).value.trim(),
        notes:      (document.getElementById('c-notes')||{value:''}).value.trim(),
        bank:       (document.getElementById('c-bank')||{value:''}).value.trim(),
        ifsc:       (document.getElementById('c-ifsc')||{value:''}).value.trim(),
        bankName:   (document.getElementById('c-bankname')||{value:''}).value.trim(),
        documents:  _cDocs,
        createdAt:  c.createdAt || today(),
        updatedAt:  today(),
      };
      if (isEdit) {
        var idx = DB.customers.findIndex(function(x){return x.id===c.id;});
        if (idx >= 0) DB.customers[idx] = obj;
      } else {
        DB.customers.unshift(obj);
      }
      persistDB(); SND.play('save'); closeMo(); go('customers');
      toast('\u2713 Customer ' + (isEdit ? 'updated' : 'added') + ': ' + name);
    }
  );
  setTimeout(function(){
    var mb = document.querySelector('.mo-bx');
    if (mb) { mb.style.maxWidth = '620px'; mb.style.maxHeight = '90vh'; }
  }, 30);
}


function editCustomer(id) {
  var c = DB.customers.find(function(x){return x.id===id;});
  if (c) openAddCustomer(c);
}

function delCustomer(id) {
  var c = DB.customers.find(function(x){return x.id===id;});
  if (!c || !confirm('Delete customer "'+c.name+'"?')) return;
  DB.customers = DB.customers.filter(function(x){return x.id!==id;});
  persistDB(); go('customers'); toast('Customer deleted');
}

function useCustomer(id) {
  var c = DB.customers.find(function(x){return x.id===id;});
  if (!c) return;
  var assignedPl = DB.pricelists.find(function(pl){return pl.assignedTo===id;});
  if (assignedPl) BLD._custPlId = assignedPl.id;
  var hasItems = BLD.boms && BLD.boms.some(function(b){return (b.items||[]).length>0;});
  if (hasItems && !confirm('Start a new quote for '+c.name+'? Unsaved BOM will be lost.')) return;
  newQuote();
  undoReset();
  BLD.customer = c.name;
  BLD.site = c.city || '';
  BLD.project = c.firm || '';
  go('build');
  toast('\u2713 Quote for ' + c.name);
}

/* ── 2. DASHBOARD CHARTS ──────────────────────────────────── */
function drawDashCharts() {
  setTimeout(function() {
    try { drawPipelineBar(); } catch(e){}
    try { drawWinRateDonut(); } catch(e){}
    try { drawMonthlyBar(); } catch(e){}
  }, 80);
}

function drawPipelineBar() {
  var cv = document.getElementById('cv-pipeline');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  var statuses = ['draft','sent','won','lost','invoiced'];
  var colors   = ['#aaa090','#1848a0','#0b6960','#b31818','#c8700a'];
  var labels   = ['Draft','Sent','Won','Lost','Invoiced'];
  var vals = statuses.map(function(s){
    return DB.quotes.filter(function(q){return q.status===s;}).reduce(function(sum,q){return sum+(q.sell||0);},0);
  });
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
  var won  = DB.quotes.filter(function(q){return q.status==='won';}).length;
  var lost = DB.quotes.filter(function(q){return q.status==='lost';}).length;
  var total = won + lost;
  var cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 10, ri = r*0.58;
  if (total === 0) {
    ctx.strokeStyle = '#e0dbd0';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx,cy,r-7,0,Math.PI*2); ctx.stroke();
    var _t3c=getComputedStyle(document.documentElement).getPropertyValue('--t3').trim()||'#aaa090';
    ctx.fillStyle = _t3c; ctx.font = '11px sans-serif'; ctx.textAlign='center';
    ctx.fillText('No data', cx, cy+4);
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

function drawMonthlyBar() {
  var cv = document.getElementById('cv-monthly');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  // Last 6 months
  var months = [];
  var now = new Date();
  for (var m=5; m>=0; m--) {
    var d = new Date(now.getFullYear(), now.getMonth()-m, 1);
    months.push({
      label: d.toLocaleString('default',{month:'short'}),
      year: d.getFullYear(), month: d.getMonth()
    });
  }
  var vals = months.map(function(mo) {
    return DB.quotes.filter(function(q){
      if (!q.savedAt) return false;
      var d = new Date(q.savedAt);
      return d.getFullYear()===mo.year && d.getMonth()===mo.month && q.status==='won';
    }).reduce(function(s,q){return s+(q.sell||0);},0);
  });
  var max = Math.max.apply(null,vals)||1;
  var bw = Math.floor((W-30)/months.length) - 4;
  months.forEach(function(mo,i){
    var bh = Math.max(2,Math.round((vals[i]/max)*(H-36)));
    var x = 15 + i*(bw+4);
    var y = H-26-bh;
    ctx.fillStyle = vals[i]>0 ? '#c8700a' : '#e4e0d8';
    ctx.fillRect(x,y,bw,bh);
    ctx.fillStyle = '#78705e'; ctx.font='10px sans-serif'; ctx.textAlign='center';
    ctx.fillText(mo.label, x+bw/2, H-8);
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
  var rows = [['Quote No','Customer','Project','Site','Date','Status','Cost','Sub-Total','Margin%','Discount%','Disc.Amt','Net Payable','GST','Saved At','BOMs']];
  DB.quotes.forEach(function(q){
    rows.push([q.qno, q.customer||'', q.project||'', q.site||'', q.date||'',
      q.status||'', q.cost||0, q.sell||0, q.margin||0, q.discount||0, q.discAmt||0, q.final||0,
      q.gst?'Yes':'No', q.savedAt||'', (q.boms||[]).length]);
  });
  downloadCSV('MY_SOLAR_Quotes_'+today()+'.csv', rows);
  toast('\u2713 Exported '+DB.quotes.length+' quotes');
}

function exportInvoicesCSV() {
  var rows = [['Invoice No','Quote No','Customer','Title','Date','Amount','Status','Note','UPI']];
  DB.invoices.forEach(function(i){
    rows.push([i.no,i.qno,i.customer||'',i.title||'',i.date,i.amount,i.status,i.note||'',CO.upi||'']);
  });
  var csv = rows.map(function(r){return r.map(function(c){return '"'+(c+'').replace(/"/g,'""')+'"';}).join(',');}).join('\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download = 'MySolar_Invoices.csv'; a.click();
  toast('✓ Invoices exported');
}
function exportPurchaseCSV() {
  var rows = [['Quote No','Customer','Date','Items','Total ₹']];
  DB.purchases.forEach(function(p){
    var tc = p.items.reduce(function(s,i){return s+i.qty*i.pRate;},0);
    rows.push([p.qno,p.customer||'',p.date,p.items.length,tc]);
  });
  downloadCSV('MY_SOLAR_Purchases_'+today()+'.csv', rows);
  toast('✓ Purchase lists exported');
}

/* ═══════════════════════════════════════════════════════════
   PRICELIST PAGE
═══════════════════════════════════════════════════════════ */
var _plFilter='', _plCat='', _plBrand='', _bomTagFilter='', _plView='list', _plSel=new Set(), _plSelAll=false, _plPriceMin='', _plPriceMax='', _plSortCol='n', _plSortDir=1;

function rPricelist() {
  var ab = aB();
  var cats = []; DB.products.forEach(function(p){if(cats.indexOf(p.cat)<0)cats.push(p.cat);});
  var brands = ab.map(function(b){return b.id;});
  var q = (_plFilter||'').toLowerCase();
  var fBrand = _plBrand || '';
  var fPmin  = _plPriceMin !== '' ? +_plPriceMin : null;
  var fPmax  = _plPriceMax !== '' ? +_plPriceMax : null;

  // Per-product stats for a specific brand or all brands
  function priceStats(pid, brandId) {
    var vals = [];
    if (brandId) {
      var v = DB.prices[brandId+'_'+pid]; if(v!==undefined&&v>0) vals.push(v);
    } else {
      ab.forEach(function(b){ var v=DB.prices[b.id+'_'+pid]; if(v!==undefined&&v>0) vals.push(v); });
    }
    if(!vals.length) return null;
    var sum=vals.reduce(function(a,b){return a+b;},0);
    return {min:Math.min.apply(null,vals),max:Math.max.apply(null,vals),avg:Math.round(sum/vals.length),cnt:vals.length};
  }
  function avgPrice(pid) { var s=priceStats(pid,fBrand); return s?s.avg:null; }

  var filtered = DB.products.filter(function(p){
    if(q && p.n.toLowerCase().indexOf(q)<0 && (p.spec||'').toLowerCase().indexOf(q)<0) return false;
    if(_plCat && p.cat!==_plCat) return false;
    if(fPmin!==null || fPmax!==null) {
      var ap=avgPrice(p.id);
      if(ap===null) return false;
      if(fPmin!==null && ap<fPmin) return false;
      if(fPmax!==null && ap>fPmax) return false;
    }
    return true;
  });

  // Sort
  filtered.sort(function(a,b){
    var av=_plSortCol==='price'?avgPrice(a.id)||0:a[_plSortCol]||a.n||'';
    var bv=_plSortCol==='price'?avgPrice(b.id)||0:b[_plSortCol]||b.n||'';
    return _plSortDir*(av<bv?-1:av>bv?1:0);
  });

  var totalPriced=DB.products.filter(function(p){return priceStats(p.id,fBrand);}).length;
  var hasFilter = q||_plCat||fBrand||(fPmin!==null)||(fPmax!==null);
  var selCnt = _plSel.size;

  /* ── View: List ───────────────────────────────────────── */
  function _th(col, label) {
    var active=_plSortCol===col;
    return '<th onclick="_plSortCol=\''+col+'\';_plSortDir*=active?-1:1;go(\'pricelist\')" '+
      'style="cursor:pointer;user-select:none;white-space:nowrap'+(active?';color:var(--A)':'')+'"'+'>'+
      label+(active?(_plSortDir>0?' ↑':' ↓'):'')+
    '</th>';
  }

  var listView = (function(){
    var rows = filtered.map(function(p){
      var st  = priceStats(p.id, fBrand);
      var ap  = st ? st.avg : null;
      var sel = _plSel.has(p.id);
      var priceCell = fBrand
        ? (ap!==null ? '<input type="number" value="'+ap+'" min="0" style="width:90px;text-align:right;padding:3px 6px;border:1.5px solid var(--bdr);border-radius:6px;font-size:12.5px;font-family:var(--mn);background:var(--sf);color:var(--t0)" onchange="DB.prices[\''+fBrand+'_'+p.id+'\']=+this.value;persistDB();SND.play(\'add\')" title="Edit price for selected brand">' : '<span style="color:var(--t4)">—</span>')
        : (ap!==null ? '\u20b9'+fmt(ap)+(st.cnt>1?'<span style="font-size:10px;color:var(--t3);margin-left:4px">('+st.cnt+')</span>':'') : '<span style="color:var(--t4)">—</span>');
      return '<tr class="hov'+(sel?' hl':'')+'" onclick="event.target.type!==\'checkbox\'&&event.target.tagName!==\'INPUT\'&&_plToggleSel(\''+p.id+'\')">' +
        '<td style="padding:8px 10px;text-align:center"><input type="checkbox" '+(sel?'checked':'')+' onchange="_plToggleSel(\''+p.id+'\')" onclick="event.stopPropagation()"></td>'+
        '<td style="padding:8px 12px;font-weight:600;color:var(--t0)">'+esc(p.n)+'</td>'+
        '<td style="padding:8px 10px">'+catTag(p.cat)+'</td>'+
        '<td style="padding:8px 10px;font-size:12px;color:var(--t2);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(p.spec||'—')+'</td>'+
        '<td style="padding:8px 10px;font-size:11px;color:var(--t3)">'+esc(p.unit||'')+'</td>'+
        '<td style="padding:8px 12px;text-align:right;font-family:var(--mn);font-weight:700;color:var(--G)">'+priceCell+'</td>'+
        (!fBrand ?
          '<td style="padding:8px 12px;text-align:right;font-family:var(--mn);color:var(--t2)">'+(st?'\u20b9'+fmt(st.min):'—')+'</td>'+
          '<td style="padding:8px 12px;text-align:right;font-family:var(--mn);color:var(--t2)">'+(st?'\u20b9'+fmt(st.max):'—')+'</td>'
        : '') +
        '<td style="padding:8px 10px;text-align:center">'+
          (st?'<span class="tag tA">'+st.cnt+(fBrand?' ✓':' brands')+'</span>':'<span class="tag tR">No price</span>')+
        '</td>'+
        '<td style="padding:6px 10px" onclick="event.stopPropagation()">'+
          '<button class="xs bA" onclick="openEditProductPrice(\''+p.id+'\')"><svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14.5 2.5l3 3L6 17H3v-3z"/></svg></button>'+
          '<button class="xs bT" onclick="openAddProductMo(\''+p.id+'\')" style="margin-left:3px">+ Price</button>'+
        '</td>'+
      '</tr>';
    }).join('');
    return '<table><thead><tr>'+
      '<th style="width:28px;text-align:center"><input type="checkbox" '+((_plSelAll&&selCnt===filtered.length)?'checked':'')+' onchange="_plToggleAll(this.checked)" title="Select all"></th>'+
      _th('n','Product')+_th('cat','Category')+'<th>Spec</th><th>Unit</th>'+
      _th('price',fBrand?'Price ('+ab.find(function(b){return b.id===fBrand;}).n+')':'Avg ₹')+
      (!fBrand?_th('n','Min ₹')+_th('n','Max ₹'):'')+'<th>Coverage</th><th style="width:90px"></th>'+
    '</tr></thead><tbody>'+rows+'</tbody></table>';
  })();

  /* ── View: Pivot (category × brand) ───────────────────── */
  var pivotView = (function(){
    var pivotCats = _plCat ? [_plCat] : cats;
    var pivotBrands = fBrand ? ab.filter(function(b){return b.id===fBrand;}) : ab.slice(0,8);
    var rows = pivotCats.map(function(cat){
      var prods = DB.products.filter(function(p){return p.cat===cat;});
      if(!prods.length) return '';
      return '<tr style="background:var(--s2);border-bottom:2px solid var(--bd2)"><td colspan="'+(pivotBrands.length+2)+'" style="padding:8px 12px;font-weight:700;font-size:13px">'+catTag(cat)+' <span style="color:var(--t3);font-size:11px">('+prods.length+' products)</span></td></tr>'+
        prods.map(function(p){
          var cells = pivotBrands.map(function(b){
            var v = DB.prices[b.id+'_'+p.id];
            return '<td style="padding:8px 10px;text-align:right;font-family:var(--mn);font-size:12px">'+(v?'<input type="number" value="'+v+'" min="0" style="width:82px;text-align:right;padding:3px 5px;border:1.5px solid var(--bdr);border-radius:5px;font-size:12px;font-family:var(--mn);background:var(--sf)" onchange="DB.prices[\''+b.id+'_'+p.id+'\']=+this.value;persistDB();SND.play(\'add\')">':'<input type="number" placeholder="—" min="0" style="width:82px;text-align:right;padding:3px 5px;border:1.5px dashed var(--bdr);border-radius:5px;font-size:12px;font-family:var(--mn);background:transparent;color:var(--t3)" onchange="if(+this.value>0){DB.prices[\''+b.id+'_'+p.id+'\']=+this.value;persistDB();SND.play(\'add\');this.style.borderStyle=\'solid\'}">')+'</td>';
          }).join('');
          return '<tr class="hov"><td style="padding:8px 12px;font-size:13px;font-weight:600">'+esc(p.n)+'</td>'+cells+'<td style="padding:8px 10px;text-align:right;font-family:var(--mn);font-size:11px;color:var(--t3)">'+(priceStats(p.id)?'\u20b9'+fmt(priceStats(p.id).avg):'')+'</td></tr>';
        }).join('');
    }).join('');
    return '<div style="overflow-x:auto"><table style="min-width:600px"><thead><tr>'+
      '<th style="min-width:160px">Product</th>'+
      pivotBrands.map(function(b){return '<th style="text-align:right;min-width:100px">'+esc(b.n)+'</th>';}).join('')+
      '<th style="text-align:right">Avg</th>'+
    '</tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<div style="font-size:11px;color:var(--t3);margin-top:8px">Showing '+pivotBrands.length+' of '+ab.length+' brands · Edit any cell to update price instantly</div>';
  })();

  /* ── Pricelist Templates ───────────────────────────────── */
  var tplHtml = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">'+
    '<span style="font-size:12px;font-weight:700;color:var(--t2)"> Saved Pricelists:</span>'+
    (DB.pricelists.length ? DB.pricelists.map(function(pl){
      return '<button class="sm" onclick="openPricelistTpl(\''+pl.id+'\')">'+esc(pl.name)+'</button>';
    }).join('') : '<span style="font-size:11px;color:var(--t4)">None saved yet</span>') +
    '<button class="sm bA" onclick="savePricelistTpl()">+ Save Current</button>'+
  '</div>';

  /* ── Bulk Action Bar ───────────────────────────────────── */
  var bulkBar = selCnt>0 ? '<div style="display:flex;align-items:center;gap:8px;padding:8px 14px;background:var(--Alt);border:1.5px solid var(--Amd);border-radius:10px;margin-bottom:10px;flex-wrap:wrap">'+
    '<span style="font-size:13px;font-weight:700;color:var(--Adk)">'+selCnt+' selected</span>'+
    '<button class="sm bA" onclick="plBulkSetPrice()">₹ Set Price</button>'+
    '<button class="sm bT" onclick="plBulkExport()"> Export</button>'+
    '<button class="sm bR" onclick="plBulkClearPrices()">⊘ Clear Prices</button>'+
    '<button class="sm" onclick="_plSel=new Set();_plSelAll=false;go(\'pricelist\')">Deselect</button>'+
  '</div>' : '';

  return '<div class="fin" style="max-width:1200px">'+
    /* KPI strip */
    '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px">'+
      _plKpi(' Total Products', DB.products.length, 'tA')+
      _plKpi('✓ Priced', totalPriced, 'tT')+
      _plKpi(' Unpriced', DB.products.length-totalPriced, DB.products.length-totalPriced>0?'tR':'tT')+
      _plKpi(' Brands', aB().length, 'tB')+
    '</div>'+

    /* Pricelist templates row */
    tplHtml+

    /* Filter toolbar */
    '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:10px 14px;background:var(--sf);border:1px solid var(--bd2);border-radius:12px">'+
      '<input id="pl-search" placeholder=" Search…" value="'+esc(_plFilter)+'" '+
        'oninput="_plFilter=this.value;go(\'pricelist\')" '+
        'onkeydown="if(event.key===\'Escape\'){_plFilter=\'\';go(\'pricelist\')}" '+
        'style="width:180px;padding:7px 11px;border:1.5px solid var(--bd2);border-radius:9px;font-size:13px;background:var(--sf);color:var(--t0)">'+
      '<select onchange="_plCat=this.value;go(\'pricelist\')" style="padding:7px 11px;border:1.5px solid var(--bd2);border-radius:9px;font-size:13px;background:var(--sf);color:var(--t0)">'+
        '<option value="">All Categories</option>'+
        cats.map(function(c){return '<option value="'+esc(c)+'"'+(_plCat===c?' selected':'')+'>'+esc(c)+'</option>';}).join('')+
      '</select>'+
      '<select onchange="_plBrand=this.value;go(\'pricelist\')" style="padding:7px 11px;border:1.5px solid var(--bd2);border-radius:9px;font-size:13px;background:var(--sf);color:var(--t0)" title="Filter by brand (enables inline editing)">'+
        '<option value="">All Brands</option>'+
        ab.map(function(b){return '<option value="'+b.id+'"'+(_plBrand===b.id?' selected':'')+'>'+esc(b.n)+'</option>';}).join('')+
      '</select>'+
      '<span style="font-size:11px;color:var(--t3)">₹ Range:</span>'+
      '<input type="number" placeholder="Min" value="'+(_plPriceMin||'')+'" min="0" '+
        'oninput="_plPriceMin=this.value;go(\'pricelist\')" '+
        'style="width:72px;padding:6px 8px;border:1.5px solid var(--bd2);border-radius:8px;font-size:12px;text-align:right">'+
      '<input type="number" placeholder="Max" value="'+(_plPriceMax||'')+'" min="0" '+
        'oninput="_plPriceMax=this.value;go(\'pricelist\')" '+
        'style="width:72px;padding:6px 8px;border:1.5px solid var(--bd2);border-radius:8px;font-size:12px;text-align:right">'+
      /* View toggle */
      '<div class="appl-seg" style="margin-left:auto">'+
        '<button class="appl-seg-btn'+(_plView==='list'?' on':'')+'" onclick="_plView=\'list\';go(\'pricelist\')">List</button>'+
        '<button class="appl-seg-btn'+(_plView==='pivot'?' on':'')+'" onclick="_plView=\'pivot\';go(\'pricelist\')">Pivot</button>'+
      '</div>'+
      '<span class="tag tA">'+filtered.length+' products</span>'+
      (hasFilter?'<button class="sm" onclick="_plFilter=\'\';_plCat=\'\';_plBrand=\'\';_plPriceMin=\'\';_plPriceMax=\'\';go(\'pricelist\')">Clear</button>':'')+
    '</div>'+

    /* Bulk bar */
    bulkBar+

    /* Main view */
    '<div class="card" style="overflow:hidden">'+
      '<div style="display:flex;align-items:center;justify-content:space-between;padding:11px 16px;border-bottom:1px solid var(--bd2);background:var(--bg2)">'+
        '<span style="font-size:13px;font-weight:700;color:var(--t0)">MY SOLAR — Standard Pricelist'+(_plBrand?' · '+esc(ab.find(function(b){return b.id===_plBrand;})||{n:''}).n:'')+(_plCat?' · '+esc(_plCat):'')+'</span>'+
        '<div style="display:flex;gap:8px">'+
          '<button class="sm bA" onclick="openAddProductMo(null)">+ Add Product</button>'+
          '<button class="sm bG" onclick="openCustomerPricelist()"> Customer Pricelist</button>'+
        '</div>'+
      '</div>'+
      '<div class="rt-wrap">'+
        (_plView==='list' ? listView : pivotView)+
        (filtered.length===0?'<div class="empty"><div class="empty-ico"></div><div>No products match</div></div>':'')+
      '</div>'+
    '</div>'+

    '<div style="font-size:11px;color:var(--t3);padding:8px 0;text-align:right">'+
      today()+' · All prices ₹ ex-GST · Click brand column header to sort · Select brand to enable inline edit'+
    '</div>'+
  '</div>';
}

function _plKpi(label, val, cls) {
  return '<div class="card p4">' +
    '<div class="tx-xs tx-m mb1">'+label+'</div>' +
    '<div style="font-size:24px;font-weight:800;letter-spacing:-.03em" class="'+cls+'">'+val+'</div>' +
  '</div>';
}

/* ── Pricelist helpers ─────────────────────────────── */
function _plToggleSel(pid) {
  if(_plSel.has(pid)) _plSel.delete(pid); else _plSel.add(pid);
  go('pricelist');
}
function _plToggleAll(checked) {
  var ab=aB(), q=(_plFilter||'').toLowerCase();
  var vis=DB.products.filter(function(p){
    return (!q||p.n.toLowerCase().indexOf(q)>=0)&&(!_plCat||p.cat===_plCat);
  });
  _plSel=new Set(checked?vis.map(function(p){return p.id;}):[]);
  _plSelAll=checked;
  go('pricelist');
}
function plBulkSetPrice() {
  var v=prompt('Set price (₹) for '+_plSel.size+' selected products'+(  _plBrand?'  for '+_plBrand:'')+':\n(applies to currently selected brand or all brands)');
  if(v===null||isNaN(+v)||+v<0) return;
  var ab=aB(), pv=+v;
  _plSel.forEach(function(pid){
    if(_plBrand) { DB.prices[_plBrand+'_'+pid]=pv; }
    else { ab.forEach(function(b){ DB.prices[b.id+'_'+pid]=pv; }); }
  });
  persistDB(); SND.play('save');
  toast('\u2713 Price set for '+_plSel.size+' products');
  go('pricelist');
}
function plBulkClearPrices() {
  if(!confirm('Clear prices for '+_plSel.size+' products?')) return;
  var ab=aB();
  _plSel.forEach(function(pid){
    if(_plBrand) { delete DB.prices[_plBrand+'_'+pid]; }
    else { ab.forEach(function(b){ delete DB.prices[b.id+'_'+pid]; }); }
  });
  persistDB(); SND.play('remove');
  _plSel=new Set(); go('pricelist');
  toast('\u2713 Prices cleared');
}
function plBulkExport() {
  var ab=aB();
  var rows=[['Product','Category','Spec','Unit'].concat(ab.map(function(b){return b.n+' (₹)';}))];
  _plSel.forEach(function(pid){
    var p=DB.products.find(function(pr){return pr.id===pid;});
    if(!p) return;
    rows.push([p.n,p.cat,p.spec||'',p.unit||''].concat(ab.map(function(b){return DB.prices[b.id+'_'+pid]||'';})));
  });
  downloadCSV('MY_SOLAR_PricelistSelection_'+today()+'.csv',rows);
  toast('\u2713 Exported '+_plSel.size+' products');
}
function openEditProductPrice(pid) {
  var p=DB.products.find(function(pr){return pr.id===pid;});
  if(!p) return;
  var ab=aB();
  var rows=ab.map(function(b){
    var v=DB.prices[b.id+'_'+pid]||'';
    return '<div class="mo-field-row">'+
      '<span class="mo-field-lbl">'+esc(b.n)+'</span>'+
      '<div class="mo-field-val" style="display:flex;align-items:center;gap:8px">'+
        '<input type="number" id="ep-'+b.id+'" value="'+v+'" min="0" placeholder="No price" style="text-align:right;font-family:var(--mn)">'+
        (v?'<span style="font-size:11px;color:var(--t3)">&#x20B9;'+v+'</span>':'')+
      '</div>'+
    '</div>';
  }).join('');

  openMo('&#x270F; Edit Prices &#x2014; '+esc(p.n),
    '<div class="mo-section">'+
    '<div class="mo-section-hdr"><span class="mo-section-ico">&#x1F4E6;</span><span class="mo-section-title">'+esc(p.n)+' &#xB7; '+esc(p.cat||'')+'</span></div>'+
    (p.spec?'<div style="font-size:11.5px;color:var(--t3);margin-bottom:10px;padding:0 4px">'+esc(p.spec)+'</div>':'')+
    '<div class="mo-field-group">'+rows+'</div>'+
    '</div>',

    function(){
      ab.forEach(function(b){
        var el=document.getElementById('ep-'+b.id);
        if(!el) return;
        var v=+el.value;
        if(v>0) DB.prices[b.id+'_'+pid]=v;
        else delete DB.prices[b.id+'_'+pid];
      });
      persistDB(); SND.play('save');
      toast('\u2713 Prices updated for '+esc(p.n));
      go('pricelist');
    });
}
function openAddProductMo(existingId) {
  var p=existingId?DB.products.find(function(pr){return pr.id===existingId;}):null;
  var cats=[]; DB.products.forEach(function(pr){if(cats.indexOf(pr.cat)<0)cats.push(pr.cat);});
  var ab=aB();
  var catOpts=cats.map(function(c){return '<option'+(p&&p.cat===c?' selected':'')+'>'+esc(c)+'</option>';}).join('');
  var priceFields=ab.map(function(b){
    var v=p?DB.prices[b.id+'_'+(p?p.id:'')]||'':'';
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'+
      '<span style="width:120px;font-size:12px;font-weight:500">'+esc(b.n)+'</span>'+
      '<input type="number" id="np-price-'+b.id+'" value="'+v+'" min="0" placeholder="Price ₹" '+
        'style="flex:1;padding:6px 10px;border:1.5px solid var(--bdr);border-radius:8px;font-size:13px;text-align:right;font-family:var(--mn)">'+
    '</div>';
  }).join('');
  openMo(p?'Edit Product: '+esc(p.n):'+ Add New Product',
    '<div class="mo-section">'+
      '<div class="mo-section-hdr"><span class="mo-section-ico">&#x1F4E6;</span><span class="mo-section-title">Product Details</span></div>'+
      '<div class="mo-field-group">'+
        '<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="np-name" value="'+(p?esc(p.n):'')+'\" placeholder="AC MCB 32A 4P"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl req">Category</span>'+
          '<div class="mo-field-val"><select id="np-cat"><option value="">Select&#x2026;</option>'+catOpts+'<option value="__new__">+ New Category&#x2026;</option></select></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Specification</span><div class="mo-field-val"><input id="np-spec" value="'+(p?esc(p.spec||''):'')+'\" placeholder="32A 4P 10kA"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Unit</span>'+
          '<div class="mo-field-val"><select id="np-unit">'+
            ['Nos','Mtr','Set','Lot','Kg'].map(function(u){return '<option'+(p&&p.unit===u?' selected':'')+'>'+u+'</option>';}).join('')+
          '</select></div></div>'+
      '</div>'+
      '<div class="mo-section-hdr" style="margin-top:14px"><span class="mo-section-ico">&#x1F3F7;</span><span class="mo-section-title">Brand Prices (&#x20B9;) &#x2014; optional</span></div>'+
      '<div class="mo-field-group">'+
        priceFields+
      '</div>'+
    '</div>',

    function(){
      var name=document.getElementById('np-name').value.trim();
      var cat=document.getElementById('np-cat').value;
      if(cat==='__new__') cat=prompt('New category name:')||cat;
      if(!name||!cat||cat==='__new__'||cat==='Select…'){toast('\u26a0 Name and category required');return;}
      var spec=document.getElementById('np-spec').value.trim();
      var unit=document.getElementById('np-unit').value;
      if(p) {
        p.n=name; p.cat=cat; p.spec=spec; p.unit=unit;
      } else {
        var pid='prod_'+uid();
        DB.products.push({id:pid,n:name,cat:cat,spec:spec,unit:unit});
        p={id:pid};
      }
      ab.forEach(function(b){
        var el=document.getElementById('np-price-'+b.id);
        if(!el) return;
        var v=+el.value;
        if(v>0) DB.prices[b.id+'_'+p.id]=v;
      });
      persistDB(); SND.play('save');
      toast('\u2713 '+(existingId?'Updated':'Added')+': '+name);
      go('pricelist');
    });
  setTimeout(function(){var mb=document.querySelector('.mo-bx');if(mb)mb.style.maxWidth='640px';},30);
}
function savePricelistTpl() {
  var ab = aB();
  var defName = (CO.name || 'MY SOLAR') + ' Pricelist ' + today();
  openMo('Save Pricelist Template',
    '<div class="mo-field-group">' +
      '<div class="mo-field-row"><span class="mo-field-lbl req">Name</span>' +
        '<div class="mo-field-val"><input id="spl-name" value="' + esc(defName) + '"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Type</span>' +
        '<div class="mo-field-val"><select id="spl-type">' +
          ML.pricelistTypes.map(function(t) { return '<option>' + esc(t) + '</option>'; }).join('') +
        '</select></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Valid From</span>' +
        '<div class="mo-field-val"><input type="date" id="spl-from"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Valid To</span>' +
        '<div class="mo-field-val"><input type="date" id="spl-to"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span>' +
        '<div class="mo-field-val"><input id="spl-notes" placeholder="Optional..."></div></div>' +
    '</div>',
    function() {
      var name = (document.getElementById('spl-name').value || '').trim();
      if (!name) { toast(' Name required'); return; }
      var prices = {};
      DB.products.forEach(function(p) {
        ab.forEach(function(b) { var v = DB.prices[b.id + '_' + p.id]; if (v) prices[b.id + '_' + p.id] = v; });
      });
      var pl = {
        id: 'pl_' + uid(), name: name,
        type: document.getElementById('spl-type').value,
        cat: _plCat || '', brand: _plBrand || '',
        validFrom: document.getElementById('spl-from').value || '',
        validTo: document.getElementById('spl-to').value || '',
        notes: document.getElementById('spl-notes').value.trim(),
        created: today(), prices: prices, status: 'active',
        priceCount: Object.keys(prices).length
      };
      if (!DB.pricelists) DB.pricelists = [];
      DB.pricelists.push(pl);
      persistDB(); SND.play('save');
      toast('✓ Saved: ' + pl.name + ' (' + pl.priceCount + ' prices)');
      go('pricelist');
    });
  setTimeout(function() { var mb = document.querySelector('.mo-bx'); if (mb) mb.style.maxWidth = '500px'; }, 30);
}
function openPricelistTpl(plId) {
  var pl = DB.pricelists.find(function(p) { return p.id === plId; }); if (!pl) return;
  var cnt = Object.keys(pl.prices).length;
  var sc = pl.status === 'active' ? 'tT' : pl.status === 'expired' ? 'tR' : 'tA';
  openMo('Pricelist: ' + esc(pl.name),
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px">' +
      '<div class="card p4" style="text-align:center"><div style="font-size:20px;font-weight:800;color:var(--A)">' + cnt + '</div><div class="tx-xs tx-m">Prices</div></div>' +
      '<div class="card p4" style="text-align:center"><span class="tag ' + sc + '">' + esc(pl.status || 'active') + '</span><div class="tx-xs tx-m mt1">Status</div></div>' +
    '</div>' +
    '<div class="mo-field-group">' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Type</span><span class="tag tA">' + esc(pl.type || 'Standard') + '</span></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Created</span><span>' + pl.created + '</span></div>' +
      (pl.validFrom ? '<div class="mo-field-row"><span class="mo-field-lbl">Valid From</span><span>' + pl.validFrom + '</span></div>' : '') +
      (pl.validTo   ? '<div class="mo-field-row"><span class="mo-field-lbl">Valid To</span><span>'   + pl.validTo   + '</span></div>' : '') +
      (pl.notes     ? '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><span>'     + esc(pl.notes) + '</span></div>' : '') +
    '</div>' +
    '<div style="display:flex;flex-direction:column;gap:7px">' +
      '<button class="bA" onclick="loadPricelistTpl(\'' + plId + '\');closeMo()">↓ Apply to Price Matrix</button>' +
      '<button class="sm bG" onclick="openCustomerPricelist(\'' + plId + '\');closeMo()"> Customer Pricelist</button>' +
      '<button class="sm bT" onclick="exportTplCSV(\'' + plId + '\');closeMo()"> Export CSV</button>' +
      '<button class="sm" onclick="editPricelistTpl(\'' + plId + '\')">Edit Details</button>' +
      '<button class="sm bR" onclick="if(confirm(\'Delete?\')) { DB.pricelists=DB.pricelists.filter(function(p){return p.id!==\''+plId+'\';});persistDB();closeMo();go(\'pricelist\');}">Delete</button>' +
    '</div>', null);
  setTimeout(function() { var mb = document.querySelector('.mo-bx'); if (mb) mb.style.maxWidth = '460px'; }, 30);
}
function editPricelistTpl(plId) {
  var pl = DB.pricelists.find(function(p) { return p.id === plId; }); if (!pl) return;
  openMo('Edit: ' + esc(pl.name),
    '<div class="mo-field-group">' +
      '<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="epl-name" value="' + esc(pl.name) + '"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Type</span><div class="mo-field-val"><select id="epl-type">' + ML.pricelistTypes.map(function(t){return '<option'+(pl.type===t?' selected':'')+'>'+esc(t)+'</option>';}).join('') + '</select></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Status</span><div class="mo-field-val"><select id="epl-status">' + ['active','draft','expired','archived'].map(function(s){return '<option'+(pl.status===s?' selected':'')+'>'+s+'</option>';}).join('') + '</select></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Valid From</span><div class="mo-field-val"><input type="date" id="epl-from" value="' + (pl.validFrom||'') + '"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Valid To</span><div class="mo-field-val"><input type="date" id="epl-to" value="' + (pl.validTo||'') + '"></div></div>' +
      '<div class="mo-field-row"><span class="mo-field-lbl">Notes</span><div class="mo-field-val"><input id="epl-notes" value="' + esc(pl.notes||'') + '"></div></div>' +
    '</div>',
    function() {
      var n = (document.getElementById('epl-name').value || '').trim();
      if (!n) { toast(' Name required'); return; }
      pl.name = n; pl.type = document.getElementById('epl-type').value;
      pl.status = document.getElementById('epl-status').value;
      pl.validFrom = document.getElementById('epl-from').value;
      pl.validTo = document.getElementById('epl-to').value;
      pl.notes = document.getElementById('epl-notes').value.trim();
      persistDB(); SND.play('save'); toast('✓ Updated: ' + pl.name); go('pricelist');
    });
  setTimeout(function() { var mb = document.querySelector('.mo-bx'); if (mb) mb.style.maxWidth = '500px'; }, 30);
}

function loadPricelistTpl(plId) {
  var pl=DB.pricelists.find(function(p){return p.id===plId;});
  if(!pl) return;
  Object.assign(DB.prices, pl.prices);
  persistDB(); SND.play('save');
  toast('\u2713 Pricelist loaded: '+pl.name);
  go('pricelist');
}
function exportTplCSV(plId) {
  var pl=DB.pricelists.find(function(p){return p.id===plId;});
  if(!pl) return;
  var rows=[['Brand','Product ID','Product Name','Price (₹)']];
  var ab=aB();
  Object.keys(pl.prices).forEach(function(k){
    var parts=k.split('_'); var bid=parts[0], pid=parts.slice(1).join('_');
    var br=ab.find(function(b){return b.id===bid;});
    var pr=DB.products.find(function(p){return p.id===pid;});
    rows.push([(br?br.n:bid),(pr?pr.n:pid),pl.prices[k]]);
  });
  downloadCSV('PL_'+pl.name+'_'+today()+'.csv',rows);
}
function openCustomerPricelist(sourcePlId) {
  var sourcePl=sourcePlId?DB.pricelists.find(function(p){return p.id===sourcePlId;}):null;
  var custOpts=DB.customers.map(function(c){return '<option value="'+c.id+'">'+esc(c.name||c.n||'')+'</option>';}).join('');
  var ab=aB();
  openMo('\uD83D\uDC64 Create Customer Pricelist',
    '<div style="display:flex;flex-direction:column;gap:0">'+
      '<div class="mo-field-group" style="margin-bottom:10px">'+
        '<div class="mo-field-row"><span class="mo-field-lbl req">Customer</span>'+
          '<div class="mo-field-val">'+
            '<select id="cpl-cust" class="finp">'+
              '<option value="">Select customer…</option>'+custOpts+
              '<option value="__new__">+ Enter manually</option>'+
            '</select>'+
          '</div></div>'+
        '<div id="cpl-manual" style="display:none" class="mo-field-row"><span class="mo-field-lbl">Name</span>'+
          '<div class="mo-field-val"><input id="cpl-name" class="finp" placeholder="Customer name…"></div></div>'+
      '</div>'+
      '<div class="mo-field-group" style="margin-bottom:10px">'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Base Pricelist</span>'+
          '<div class="mo-field-val"><select id="cpl-pl">'+
            '<option value="">Current Price Matrix</option>'+
            DB.pricelists.map(function(pl){return '<option value="'+pl.id+'"'+(sourcePl&&sourcePl.id===pl.id?' selected':'')+'>'+esc(pl.name)+'</option>';}).join('')+
          '</select></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Discount %</span>'+
          '<div class="mo-field-val"><input type="number" id="cpl-disc" value="0" min="0" max="80"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Validity</span>'+
          '<div class="mo-field-val"><input id="cpl-val" value="30 Days"></div></div>'+
        '<div class="mo-field-row"><span class="mo-field-lbl">Currency</span>'+
          '<div class="mo-field-val"><select id="cpl-curr">'+
            ML.currencies.map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+
          '</select></div></div>'+
      '</div>'+
      '<div><span class="lbl">Category Filter</span>'+
        '<select id="cpl-cat" class="finp">'+
          '<option value="">All Categories</option>'+
          (function(){var cs=[];DB.products.forEach(function(p){if(cs.indexOf(p.cat)<0)cs.push(p.cat);});return cs.map(function(c){return '<option>'+esc(c)+'</option>';}).join('');})()  +
        '</select>'+
      '</div>'+
      '<div><span class="lbl">Notes</span><input id="cpl-notes" class="finp" placeholder="Optional notes…"></div>'+
    '</div>',
    function(){
      var custSel=document.getElementById('cpl-cust').value;
      var custName=custSel==='__new__'
        ? (document.getElementById('cpl-name').value.trim()||'Customer')
        : (function(){var c=DB.customers.find(function(cu){return cu.id===custSel;});return c?c.name||c.n||'':custSel;}());
      if(!custName){toast('\u26a0 Select a customer');return;}
      var disc=+document.getElementById('cpl-disc').value||0;
      var val=document.getElementById('cpl-val').value.trim()||'30 Days';
      var cat=document.getElementById('cpl-cat').value;
      var notes=document.getElementById('cpl-notes').value.trim();
      var selPlId=(document.getElementById('cpl-pl')||{value:''}).value;
      var priceRef=selPlId?(DB.pricelists.find(function(pl){return pl.id===selPlId;})||{prices:DB.prices}).prices:DB.prices;
      var prods=DB.products.filter(function(p){return !cat||p.cat===cat;});
      var rows=[['#','Product','Category','Specification','Unit'].concat(ab.map(function(b){return b.n+' List (₹)';})).concat(['Disc%','Net (₹)'])];
      var sr=1;
      prods.forEach(function(p){
        var vals=[];
        ab.forEach(function(b){var v=priceRef[b.id+'_'+p.id];vals.push(v||'');});
        var avgV=0,cnt2=0;ab.forEach(function(b){var v=priceRef[b.id+'_'+p.id];if(v){avgV+=v;cnt2++;}});
        var listP=cnt2?Math.round(avgV/cnt2):0;
        var netP=listP?Math.round(listP*(1-disc/100)):0;
        rows.push([sr++,p.n,p.cat,p.spec||'',p.unit||''].concat(vals).concat([disc+'%',netP?'₹'+netP:''  ]));
      });
      var rows=[['#','Product','Category','Specification','Unit'].concat(ab.map(function(b){return b.n+' List (₹)';})).concat(['Disc '+disc+'%'])];
      var sr=1;
      prods.forEach(function(p){
        var vals=[];
        ab.forEach(function(b){var v=DB.prices[b.id+'_'+p.id];vals.push(v||'');});
        var avgV=0,cnt=0;ab.forEach(function(b){var v=DB.prices[b.id+'_'+p.id];if(v){avgV+=v;cnt++;}});
        var discP=cnt?Math.round(avgV/cnt*(1-disc/100)):0;
        rows.push([sr++,p.n,p.cat,p.spec||'',p.unit||''].concat(vals).concat([discP?'\u20b9'+discP:'']));
      });
      downloadCSV('CustomerPricelist_'+custName+'_'+today()+'.csv',rows);
      SND.play('save');
      toast('\u2713 Customer pricelist exported for '+custName+' ('+disc+'% discount)');
    });
  document.getElementById&&setTimeout(function(){
    var sel=document.getElementById('cpl-cust');
    if(sel) sel.onchange=function(){
      var m=document.getElementById('cpl-manual');
      if(m) m.style.display=this.value==='__new__'?'':'none';
    };
    var mb=document.querySelector('.mo-bx');if(mb){mb.style.maxWidth='580px';mb.style.maxHeight='90vh';}
  },40);
}

function exportPricelistCSV() {
  var ab = aB();
  var rows = [['Sr.','Product','Category','Specification','Unit','Min Price (₹)','Max Price (₹)','Avg Price (₹)','Brands Available']];
  var sr = 1;
  DB.products.forEach(function(p) {
    var vals = [];
    ab.forEach(function(b){ var v=DB.prices[b.id+'_'+p.id]; if(v!==undefined&&v>0) vals.push(v); });
    var minP = vals.length ? Math.min.apply(null,vals) : '';
    var maxP = vals.length ? Math.max.apply(null,vals) : '';
    var avgP = vals.length ? Math.round(vals.reduce(function(a,b){return a+b;},0)/vals.length) : '';
    rows.push([sr++, p.n, p.cat, p.spec||'', p.unit||'', minP, maxP, avgP, vals.length]);
  });
  downloadCSV('MY_SOLAR_StandardPricelist_'+today()+'.csv', rows);
  SND.play('save');
  toast('\u2713 Pricelist exported — '+DB.products.length+' products');
}

function printPricelist() {
  var ab = aB();
  var cats = [];
  DB.products.forEach(function(p){ if(cats.indexOf(p.cat)<0) cats.push(p.cat); });

  var tableRows = '';
  var sr = 1;
  DB.products.forEach(function(p) {
    var vals = {};
    ab.forEach(function(b){ var v=DB.prices[b.id+'_'+p.id]; if(v!==undefined&&v>0) vals[b.n]=v; });
    var vArr = Object.values(vals);
    var minP = vArr.length ? Math.min.apply(null,vArr) : null;
    var avgP = vArr.length ? Math.round(vArr.reduce(function(a,b){return a+b;},0)/vArr.length) : null;
    var maxP = vArr.length ? Math.max.apply(null,vArr) : null;
    tableRows += '<tr style="border-bottom:1px solid #e5e5ea">' +
      '<td style="padding:6px 8px;color:#86868b;font-size:11px">'+(sr++)+'</td>' +
      '<td style="padding:6px 8px;font-weight:600;font-size:12.5px">'+p.n+'</td>' +
      '<td style="padding:6px 8px"><span style="background:#e0f4f1;color:#064840;padding:2px 7px;border-radius:10px;font-size:10px;font-weight:700">'+p.cat+'</span></td>' +
      '<td style="padding:6px 8px;font-size:11.5px;color:#424245">'+p.spec+'</td>' +
      '<td style="padding:6px 8px;text-align:center;font-size:11px;color:#86868b">'+p.unit+'</td>' +
      '<td style="padding:6px 8px;text-align:right;font-weight:700;color:#1a7a40;font-family:monospace">'+(avgP!=null?'\u20b9'+avgP:'—')+'</td>' +
      '<td style="padding:6px 8px;text-align:right;font-family:monospace;color:#424245">'+(minP!=null?'\u20b9'+minP:'—')+'</td>' +
      '<td style="padding:6px 8px;text-align:right;font-family:monospace;color:#424245">'+(maxP!=null?'\u20b9'+maxP:'—')+'</td>' +
      '<td style="padding:6px 8px;text-align:center;font-size:11px">'+(vArr.length?vArr.length+' brands':'<span style="color:#c42424">Unpriced</span>')+'</td>' +
    '</tr>';
  });

  var co = CO;
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
    '<title>MY SOLAR — Standard Price List</title>' +
    '<style>' +
      'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-size:12px;margin:0;padding:24px;color:#1d1d1f}' +
      'h1{font-size:20px;font-weight:800;color:#c8700a;margin:0 0 2px;letter-spacing:-.02em}' +
      '.sub{font-size:12px;color:#86868b;margin-bottom:20px}' +
      '.kpi-row{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}' +
      '.kpi{border:1px solid #e5e5ea;border-radius:10px;padding:10px 14px}' +
      '.kpi-v{font-size:20px;font-weight:800;color:#1d1d1f}' +
      '.kpi-l{font-size:10px;color:#86868b;text-transform:uppercase;letter-spacing:.06em;margin-top:2px}' +
      'table{width:100%;border-collapse:collapse;font-size:11.5px}' +
      'thead th{background:#f5f5f7;padding:7px 8px;text-align:left;font-size:10px;font-weight:700;color:#86868b;text-transform:uppercase;letter-spacing:.05em;border-bottom:2px solid #e5e5ea}' +
      'tbody tr:nth-child(even){background:#fafaf8}' +
      '.foot{margin-top:16px;font-size:10px;color:#86868b;border-top:1px solid #e5e5ea;padding-top:10px;display:flex;justify-content:space-between}' +
      '@media print{@page{margin:15mm;size:A4 landscape}button{display:none!important}.no-print{display:none}}' +
      '.print-btn{background:#c8700a;color:#fff;border:none;padding:8px 18px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;margin-bottom:16px}' +
    '</style></head><body>' +
    '<div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:16px">' +
      '<div>' +
        '<h1> Standard Price List</h1>' +
        '<div class="sub">'+(co.name||'MY SOLAR')+' · '+(co.address||'')+' · Generated: '+today()+'</div>' +
      '</div>' +
      '<button class="print-btn no-print" onclick="window.print()"> Print / Save PDF</button>' +
    '</div>' +
    '<div class="kpi-row">' +
      '<div class="kpi"><div class="kpi-v">'+DB.products.length+'</div><div class="kpi-l">Total Products</div></div>' +
      '<div class="kpi"><div class="kpi-v">'+DB.products.filter(function(p){var v=false;ab.forEach(function(b){if(DB.prices[b.id+"_"+p.id])v=true;});return v;}).length+'</div><div class="kpi-l">Priced Products</div></div>' +
      '<div class="kpi"><div class="kpi-v">'+ab.length+'</div><div class="kpi-l">Active Brands</div></div>' +
      '<div class="kpi"><div class="kpi-v">'+Object.keys(DB.prices).length+'</div><div class="kpi-l">Price Entries</div></div>' +
    '</div>' +
    '<table><thead><tr>' +
      '<th style="width:30px">#</th><th style="min-width:160px">Product</th>' +
      '<th>Category</th><th>Specification</th><th style="width:50px">Unit</th>' +
      '<th style="text-align:right">Avg Price</th>' +
      '<th style="text-align:right">Min Price</th>' +
      '<th style="text-align:right">Max Price</th>' +
      '<th style="text-align:center">Brands</th>' +
    '</tr></thead><tbody>'+tableRows+'</tbody></table>' +
    '<div class="foot">' +
      '<span>MY SOLAR Box Estimator 360 · Standard Price Reference</span>' +
      '<span>All prices in ₹ (INR) ex-GST · Internal use only · Prices subject to change</span>' +
    '</div>' +
  '</body></html>';

  var w = window.open('', '_blank', 'width=1200,height=800');
  if (w) { w.document.write(html); w.document.close(); }
}

function exportPriceCSV() {
  var rows = [['Product','Category','Spec','Brand','Rate (₹)']];
  DB.products.forEach(function(p){
    var hasPrices = false;
    DB.brands.forEach(function(b){
      var v = DB.prices[b.id+'_'+p.id];
      if (v !== undefined) {
        rows.push([p.n, p.cat, p.spec||'', b.n, v]);
        hasPrices = true;
      }
    });
    if (!hasPrices) rows.push([p.n, p.cat, p.spec||'', '—', '—']);
  });
  downloadCSV('MY_SOLAR_PriceMatrix_'+today()+'.csv', rows);
  toast('\u2713 Price matrix exported');
}

function exportCustomersCSV() {
  var rows = [['Name','Firm','Type','Phone','Phone2','Email','Website','City','State','PIN','Country','GSTIN','GST Type','PAN','Payment Terms','Credit Limit','Rating','Priority','Lead Source','Salesperson','Tags','Bank','IFSC','Bank Name','Notes','Documents','Created']];
  DB.customers.forEach(function(c){
    rows.push([c.name,c.firm||'',c.type||'',c.phone||'',c.phone2||'',c.email||'',c.website||'',c.city||'',c.state||'',c.pin||'',c.country||'India',c.gstin||'',c.gstType||'',c.pan||'',c.payTerms||'',c.creditLimit||'',c.rating||'',c.priority||'',c.source||'',c.salesperson||'',(c.tags||[]).join(';'),c.bank||'',c.ifsc||'',c.bankName||'',c.notes||'',(c.documents||[]).length,c.createdAt||'']);
  });
  downloadCSV('MY_SOLAR_Customers_'+today()+'.csv', rows);
  toast('\u2713 Customers exported');
}

function exportAllDataJSON() {
  var backup = {
    version: 'v6', exportedAt: new Date().toISOString(),
    customers: DB.customers, quotes: DB.quotes, invoices: DB.invoices,
    purchases: DB.purchases, prices: DB.prices, pricelists: DB.pricelists,
    bomGroups: DB.bomGroups, activity: (DB.activity||[]).slice(0,200),
    co: CO
  };
  var blob = new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'MySolar_Backup_'+today()+'.json';
  a.click();
  SND.play('save');
  toast('\u2713 Full backup exported');
  log('Data backup exported');
}
function importDataJSON() {
  var inp = document.createElement('input');
  inp.type='file'; inp.accept='.json';
  inp.onchange = function(e) {
    var f = e.target.files[0]; if(!f) return;
    var r = new FileReader();
    r.onload = function(ev) {
      try {
        var d = JSON.parse(ev.target.result);
        if (!d.quotes && !d.customers) { toast('\u26a0 Invalid backup file', 4000, 'error'); return; }
        if (!confirm('Import backup? This will MERGE with existing data (quotes/customers). Existing prices will be replaced.')) return;
        if (d.customers && d.customers.length) {
          d.customers.forEach(function(c){
            if (!DB.customers.find(function(x){return x.id===c.id;})) DB.customers.push(c);
          });
        }
        if (d.quotes && d.quotes.length) {
          d.quotes.forEach(function(q){
            if (!DB.quotes.find(function(x){return x.id===q.id;})) DB.quotes.unshift(q);
          });
        }
        if (d.prices) Object.assign(DB.prices, d.prices);
        if (d.pricelists) d.pricelists.forEach(function(pl){
          if (!DB.pricelists.find(function(x){return x.id===pl.id;})) DB.pricelists.push(pl);
        });
        persistDB(); SND.play('quote');
        toast('\u2713 Backup imported: '+((d.quotes||[]).length)+' quotes, '+((d.customers||[]).length)+' customers');
        go('dash');
      } catch(e) { toast('\u26a0 Import failed: '+e.message, 5000, 'error'); }
    };
    r.readAsText(f);
  };
  inp.click();
}

function downloadCSV(filename, rows) {
  var csv = rows.map(function(row){
    return row.map(function(cell){
      var s = String(cell).replace(/"/g,'""');
      return (s.includes(',') || s.includes('"') || s.includes('\n')) ? '"'+s+'"' : s;
    }).join(',');
  }).join('\r\n');
  var blob = new Blob(['\uFEFF'+csv], {type:'text/csv;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

/* ── 4. QUOTE EXPIRY ALERTS ───────────────────────────────── */
function quoteExpireDays(q) {
  if (!q.date || !q.validity) return null;
  var _v=(q.validity||'').toString().trim();
  var days=parseInt(_v);
  if(isNaN(days)){var _m=_v.match(/^(\d+)/);if(_m)days=parseInt(_m[1]);else return null;}
  var created = new Date(q.date);
  if (isNaN(created)) return null;
  var expires = new Date(created.getTime() + days*24*60*60*1000);
  var diff = Math.ceil((expires - new Date()) / (24*60*60*1000));
  return diff;
}

function expiryBadge(q) {
  if (q.status === 'won' || q.status === 'lost' || q.status === 'invoiced') return '';
  var d = quoteExpireDays(q);
  if (d === null) return '';
  if (d < 0)  return '<span class="tag" style="background:var(--Rlt);color:var(--R);font-size:9.5px">Expired</span>';
  if (d <= 3) return '<span class="tag" style="background:var(--Rlt);color:var(--R);font-size:9.5px">Expires in '+d+'d</span>';
  if (d <= 7) return '<span class="tag" style="background:var(--Alt);color:var(--Adk);font-size:9.5px">'+d+'d left</span>';
  return '';
}

function getExpiringQuotes() {
  return DB.quotes.filter(function(q){
    if (q.status==='won'||q.status==='lost'||q.status==='invoiced') return false;
    var d = quoteExpireDays(q);
    return d !== null && d <= 7;
  });
}

/* ── 5. WHATSAPP / EMAIL SHARE ────────────────────────────── */
function shareQuote(qid) {
  var q = DB.quotes.find(function(x){return x.id==qid;});
  if (!q) return;
  var expiring = expiryBadge(q);
  var msg =
    '*Quotation from ' + (CO.name||'MY SOLAR') + '*\n\n' +
    'Quote No: ' + q.qno + '\n' +
    'Customer: ' + (q.customer||'—') + '\n' +
    'Project: '  + (q.project||'—')  + '\n' +
    'Date: '     + q.date + '\n' +
    'Validity: ' + (q.validity||'30 Days') + '\n\n' +
    'Total Amount: \u20b9' + fmt(q.final) + (q.discount?' ('+q.discount+'% disc)':'') + '\n\n' +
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
      '<button class="sm bA" onclick="shareViaEmail(\'' + esc(q.qno) + '\',\'' + esc(q.customer||'') + '\')" style="gap:6px;flex:1">'+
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
  window.open('https://wa.me/?text='+text, '_blank');
}

function shareViaEmail(qno, customer) {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  var subject = encodeURIComponent('Quotation ' + qno + ' from ' + (CO.name||'MY SOLAR'));
  var body = encodeURIComponent(msg.value);
  window.location.href = 'mailto:?subject='+subject+'&body='+body;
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

/* ── 6. DISCOUNT IN STEP 3 ────────────────────────────────── */
function setDiscount(val) {
  BLD.discount = Math.min(Math.max(+(val||0), 0), 100);
  bldSnapDebounced('Set discount');
  autoSaveSchedule();
  var di = document.getElementById('s3-discount');
  if (di && +di.value !== BLD.discount) di.value = BLD.discount;
  di && (di.style.borderColor = BLD.discount > 0 ? 'var(--R)' : 'var(--bdr)');
  di && (di.style.color = BLD.discount > 0 ? 'var(--R)' : 'var(--t0)');
  di && (di.style.fontWeight = BLD.discount > 0 ? '700' : '400');
  updSumNew();
}

/* ── 7. EXPIRY ALERT on Dashboard ────────────────────────── */
function rExpiryAlerts() {
  var exp = getExpiringQuotes();
  if (!exp.length) return '';
  return '<div class="card p4" style="border-left:4px solid var(--R);background:var(--Rlt);margin-bottom:14px">' +
    '<div class="flex ic g2 mb2"><span style="font-size:16px">\u26a0\ufe0f</span>'+
    '<span class="fw7" style="color:var(--R)">' + exp.length + ' Quote' + (exp.length>1?'s':'')+
    ' expiring soon</span></div>' +
    '<div style="display:flex;flex-direction:column;gap:4px">' +
    exp.slice(0,5).map(function(q){
      var d = quoteExpireDays(q);
      return '<div class="flex ic jb" style="font-size:12.5px">'+
        '<span class="fw6">'+esc(q.qno)+' — '+esc(q.customer||'—')+'</span>'+
        '<span style="color:var(--R);font-weight:700">'+(d<0?'Expired':d+'d left')+'</span>'+
      '</div>';
    }).join('') +
    (exp.length>5?'<div class="tx-xs tx-m">…and '+(exp.length-5)+' more</div>':'')+
    '</div></div>';
}

/* ── 8. ACTIVITY LOG (enhanced) ──────────────────────────── */
function rActivityLog() {
  if (!DB.activity.length) return '<div class="tx-sm tx-m" style="text-align:center;padding:20px">No activity yet</div>';
  return '<div style="display:flex;flex-direction:column;gap:0">' +
    DB.activity.slice(0,30).map(function(a, i) {
      var dotColor = a.msg.includes('saved')||a.msg.includes('Quote') ? 'var(--A)' :
          a.msg.includes('Invoice') ? 'var(--B)' :
          a.msg.includes('Purchase') ? 'var(--T)' :
          a.msg.includes('Margin') ? 'var(--P)' : 'var(--t3)';
      return '<div style="display:flex;align-items:flex-start;gap:10px;padding:8px 0;'+
        (i<DB.activity.length-1?'border-bottom:1px solid var(--bdr)':'')+'">' +
        '<span style="width:8px;height:8px;border-radius:50%;background:'+dotColor+';flex-shrink:0;margin-top:5px"></span>'+
        '<div style="flex:1;min-width:0">'+
          '<div style="font-size:12.5px;font-weight:600;color:var(--t0)">'+esc(a.msg)+'</div>'+
          '<div style="font-size:11px;color:var(--t3)">'+esc(a.ts||'')+'</div>'+
        '</div></div>';
    }).join('') +
    '</div>';
}

function showActivityLog() {
  openMo('\ud83d\udcdd Activity Log', rActivityLog(), null);
  setTimeout(function(){
    var mb=document.querySelector('.mo-bx'); if(mb){mb.style.maxWidth='520px';}
    var mf=document.getElementById('mo-f'); if(mf) mf.innerHTML='<button class="sm bG" onclick="DB.activity=[];persistDB();closeMo();toast(\' Activity cleared\')">Clear</button><button class="sm" onclick="closeMo()">Close</button>';
  },30);
}

/* ── go() extension for customers ────────────────────────── */
var _gapOrigGo = go;
go = function(pg) {
  if (pg === 'price') {
    _gapOrigGo(pg);
    return;
  }
  if (pg === 'dash') {
    _gapOrigGo(pg);
    return;
  }
  if (pg === 'customers') {
    PAGE = pg;
    document.querySelectorAll('.sni,.ni').forEach(function(n){n.classList.remove('on');});
    var ni = document.getElementById('sni-customers');
    if (ni) ni.classList.add('on');
    var _tbt=document.getElementById('tbt');
    var _tbs=document.getElementById('tbs');
    if(_tbt) _tbt.textContent = META['customers'] ? META['customers'][0] : 'Customers';
    if(_tbs) _tbs.textContent = META['customers'] ? META['customers'][1] : '';
    var _tw_c2=document.getElementById('tbar-wrap'); if(_tw_c2) _tw_c2.style.display='flex';
    var ta = document.getElementById('tbar-acts');
    if (ta) ta.innerHTML =
      '<button class="sm bA" onclick="openAddCustomer()">+ Add Customer</button>' +
      '<button class="sm" onclick="exportCustomersCSV()">\u2193 Export CSV</button>';
    document.getElementById('cnt').innerHTML = rCustomers();
    return;
  }
  _gapOrigGo(pg);
};



/* ═══════════════════════════════════════════════════════
   COMMAND PALETTE
═══════════════════════════════════════════════════════ */
var _cmdOpen = false;
var _cmdIdx  = -1;
var _cmdItems = [];

var CMD_ACTIONS = [
  {ico:'',  label:'New Estimate',          sub:'Start a new quote wizard',        key:'N',  fn:'newQuote()'},
  {ico:'', label:'View Quotes',            sub:'All quotations list',             key:'Q',  fn:"go('quotes')"},
  {ico:'', label:'Dashboard',              sub:'KPIs, pipeline, analytics',       key:'D',  fn:"go('dash')"},
  {ico:'', label:'Customers',              sub:'Customer database',               key:'',   fn:"go('customers')"},
  {ico:'', label:'Purchase Lists',         sub:'Component procurement',           key:'',   fn:"go('purchase')"},
  {ico:'', label:'Invoices',               sub:'Billing & payments',              key:'',   fn:"go('invoices')"},
  {ico:'', label:'Price Matrix',           sub:'Brand × product rates',           key:'P',  fn:"go('price')"},
  {ico:'',  label:'Masters',               sub:'Products, brands, templates',     key:'',   fn:"go('masters')"},
  {ico:'', label:'Company Profile',        sub:'Logo, address, defaults',         key:'',   fn:"go('profile')"},
  {ico:'', label:'Change Theme',           sub:'Switch color theme',              key:'T',  fn:"go('settings')"},
  {ico:'', label:'Cost Breakdown',         sub:'Open breakdown for active BOM',   key:'B',  fn:'showBomBreakdownForQuote(BLD.activeBom)'},
  {ico:'', label:'Save Quote',             sub:'Save current estimate',           key:'S',  fn:'saveQuote()'},
  {ico:'',  label:'Print / PDF',           sub:'Print or save as PDF',            key:'',   fn:'printWithBOMSelector()'},
  {ico:'↓',  label:'Export Quotes CSV',      sub:'Download all quotes',             key:'',   fn:'exportQuotesCSV()'},
  {ico:'↓',  label:'Export Price CSV',       sub:'Download price matrix',           key:'',   fn:'exportPriceCSV()'},
  {ico:'', label:'Activity Log',           sub:'See recent actions',              key:'',   fn:'showActivityLog()'},
  {ico:'', label:'How to Use',             sub:'Open usage guide',                key:'',   fn:'showHowTo()'},
  {ico:'⌨', label:'Keyboard Shortcuts',    sub:'View all shortcuts',              key:'/',  fn:'showKeyboardShortcuts()'},
];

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
  q = q.toLowerCase().trim();
  _cmdItems = [];
  var matched = [];

  if (!q) {
    matched = CMD_ACTIONS.slice(0, 8);
  } else {
    matched = CMD_ACTIONS.filter(function(a) {
      return a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q);
    });
    // Also search quotes
    var qMatches = DB.quotes.filter(function(qo) {
      return (qo.qno + ' ' + qo.customer + ' ' + qo.project).toLowerCase().includes(q);
    }).slice(0, 4).map(function(qo) {
      return {ico:'', label: qo.qno + ' — ' + (qo.customer||'No customer'),
              sub: '₹' + fmt(qo.final) + ' · ' + qo.status, key:'', fn:"editQ('"+qo.id+"')"};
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
        '<div class="cmd-ico2" style="font-size:11px;font-weight:700">'+((a.label||'?').charAt(0).toUpperCase())+'</div>'+
        '<div style="flex:1;min-width:0">'+
          '<div class="cmd-label">'+esc(a.label)+'</div>'+
          '<div class="cmd-sub">'+esc(a.sub)+'</div>'+
        '</div>'+
        (a.key ? '<kbd class="cmd-kbd">'+a.key+'</kbd>' : '')+
      '</div>';
    }).join('');
}
function execCmdItem(idx) {
  var action = _cmdItems[idx];
  if (!action) return;
  closeCmdPal();
  setTimeout(function() { try { eval(action.fn); } catch(e) { toast(' ' + e.message); } }, 60);
}
function cmdPalKey(e) {
  if (!_cmdOpen) return;
  if (e.key === 'Escape') { closeCmdPal(); e.preventDefault(); return; }
  if (e.key === 'ArrowDown') {
    _cmdIdx = Math.min(_cmdIdx + 1, _cmdItems.length - 1);
    renderCmdResults(document.getElementById('cmd-input').value);
    e.preventDefault();
  } else if (e.key === 'ArrowUp') {
    _cmdIdx = Math.max(_cmdIdx - 1, -1);
    renderCmdResults(document.getElementById('cmd-input').value);
    e.preventDefault();
  } else if (e.key === 'Enter') {
    if (_cmdIdx >= 0) execCmdItem(_cmdIdx);
    e.preventDefault();
  }
}

/* ═══════════════════════════════════════════════════════
   AUTO-SAVE DRAFT
═══════════════════════════════════════════════════════ */
var _autoSaveT = null;
var _autoSaveDirty = false;

function autoSaveNow() {
  if (!BLD || !BLD.boms || BLD.step < 2) return;
  try {
    localStorage.setItem(_ckey('draft'), JSON.stringify({bld: BLD, ts: new Date().toISOString()}));
    var dot = document.getElementById('autosave-dot');
    if (dot) { dot.className = 'saved'; setTimeout(function(){ dot.className=''; }, 2000); }
    _autoSaveDirty = false;
  } catch(e) { console.error('autoSave failed:', e); }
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
  try { localStorage.removeItem('ms_draft'); } catch(e) {}
  var dot = document.getElementById('autosave-dot');
  if (dot) dot.className = '';
}
function checkDraftRestore() {
  // Draft restore dialog disabled
  try {
  } catch(e) {}
  try {
    var raw = localStorage.getItem(_ckey('draft'));
    if (!raw) return;
    var d = JSON.parse(raw);
    if (!d || !d.bld || !d.bld.boms || !d.bld.boms.length) return;
    var dt = new Date(d.ts);
    var mins = Math.round((Date.now() - dt.getTime()) / 60000);
    var label;
    if (mins < 1)         label = 'just now';
    else if (mins < 60)   label = mins + 'm ago';
    else if (mins < 1440) label = Math.round(mins/60) + 'h ago';
    else if (mins < 10080)label = Math.round(mins/1440) + 'd ago';
    else                  label = Math.round(mins/10080) + 'w ago';
    var safeQno = String(d.bld.qno||'?').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    var safeCust = String(d.bld.customer||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    var msg = ' Unsaved draft (' + label + '): ' + safeQno +
              (safeCust ? ' — ' + safeCust : '');
    // Show toast with restore action
    var t = document.getElementById('toast');
    if (t) {
      t.innerHTML = msg + ' <button onclick="restoreDraft()" style="margin-left:10px;background:rgba(255,255,255,.25);border:1px solid rgba(255,255,255,.4);color:#fff;padding:2px 8px;border-radius:4px;font-size:11px;cursor:pointer;font-family:var(--font)">Restore</button>' +
                    '<button onclick="discardDraft()" style="margin-left:4px;background:none;border:none;color:rgba(255,255,255,.7);font-size:11px;cursor:pointer;font-family:var(--font)">Discard</button>';
      t.className = 'on draft-toast';
    }
  } catch(e) {}
}
function restoreDraft() {
  try {
    var raw = localStorage.getItem(_ckey('draft'));
    if (!raw) return;
    var d = JSON.parse(raw);
    if (!d || !d.bld) return;
    BLD=JSON.parse(JSON.stringify(d.bld));
    go('build');
    toast('✓ Draft restored');
    autoSaveClear();
  } catch(e) { toast(' Could not restore draft'); }
}
function discardDraft() {
  autoSaveClear();
  var t = document.getElementById('toast');
  if (t) t.className = '';
  toast('Draft discarded');
}

/* ═══════════════════════════════════════════════════════
   QUOTE NOTES
═══════════════════════════════════════════════════════ */
var _notesQid = null;

function openNotes(qid) {
  var q = DB.quotes.find(function(x){return x.id==qid;});
  if (!q) return;
  _notesQid = qid;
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
  var q=DB.quotes.find(function(x){return x.id===_notesQid;});
  if(!q||!q.notes) return;
  q.notes.splice(idx,1);
  persistDB();
  renderNotes(q);
}
function addNote() {
  var ta = document.getElementById('note-text');
  if (!ta || !ta.value.trim() || !_notesQid) return;
  var q = DB.quotes.find(function(x){return x.id===_notesQid;});
  if (!q) return;
  q.notes = q.notes || [];
  q.notes.unshift({text: ta.value.trim(), ts: new Date().toISOString(), author: CO.name||'You'});
  ta.value = '';
  persistDB();
  renderNotes(q);
  log('Note added to ' + q.qno);
}

/* ═══════════════════════════════════════════════════════
   MARGIN OPTIMIZER
═══════════════════════════════════════════════════════ */
function showMarginOptimizer() {
  if (!BLD || !BLD.boms || !BLD.boms.length) { toast(' No BOM loaded'); return; }
  var all = calcAllBoms() || {totalCost:0, totalSell:0};
  var cost = all.totalCost || 1;
  var presets = [15, 20, 25, 30, 35, 40];

  function calcSell(m) { return Math.round(cost * (1 + m/100)); }
  function calcMargin(s) { return Math.round((s-cost)/cost*100*10)/10; }

  var body =
    '<div style="margin-bottom:16px">' +
      '<div style="font-size:12px;color:var(--t2);margin-bottom:4px">Cost Base: <span class="amt" style="font-weight:700;color:var(--t0)">₹'+fmt(cost)+'</span></div>' +
      '<div style="font-size:12px;color:var(--t2)">Current Margin: <span class="amt" style="font-weight:700;color:var(--A)" id="mo-cur-m">'+BLD.margin+'%</span>  ₹<span class="amt" id="mo-cur-s">'+fmt(calcSell(BLD.margin))+'</span></div>' +
    '</div>' +
    '<div style="margin-bottom:16px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">' +
        '<label class="lbl">Target Margin %</label>' +
        '<span class="amt m-badge good" id="mo-pct">'+BLD.margin+'%</span>' +
      '</div>' +
      '<input type="range" min="5" max="60" step="0.5" value="'+BLD.margin+'" id="mo-slider" style="width:100%;accent-color:var(--A)" oninput="updateMO(this.value)">' +
      '<div style="display:flex;justify-content:space-between;font-size:10px;color:var(--t3);margin-top:2px"><span>5%</span><span>60%</span></div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">' +
    presets.map(function(p) {
      return '<button class="sm" onclick="document.getElementById(\'mo-slider\').value='+p+';updateMO('+p+')" style="flex:1">'+p+'%</button>';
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
        '<div id="mo-bar" style="height:100%;background:linear-gradient(90deg,var(--A),var(--G));border-radius:3px;width:'+Math.min(BLD.margin/60*100,100)+'%;transition:width .2s"></div>' +
      '</div>' +
    '</div>';

  openMo(' Margin Optimizer', body, function() {
    var sl = document.getElementById('mo-slider');
    if (sl) {
      bldSnap('Set margin via optimizer');
      BLD.margin = parseFloat(sl.value);
      updSumNew();
      // Update the visible margin range if on step 2/3
      var rng = document.getElementById('mg-rng');
      if (rng) { rng.value = BLD.margin; var mgv = document.getElementById('mg-val'); if(mgv) mgv.textContent = BLD.margin+'%'; }
      var rng3 = document.getElementById('mg-rng'); // step 3 same id
      log('Margin set to ' + BLD.margin + '%');
      toast(' Margin set to ' + BLD.margin + '% · Save to keep');
    }
  });
  setTimeout(function(){
    var mb = document.querySelector('.mo-bx');
    if(mb) mb.style.maxWidth = '420px';
    var mf = document.getElementById('mo-f');
    if(mf) mf.innerHTML = '<button class="sm" onclick="closeMo()">Cancel</button><button class="bA" onclick="moOk()">Apply Margin</button>';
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

/* ═══════════════════════════════════════════════════════
   QUICK QUOTE FROM TEMPLATE
═══════════════════════════════════════════════════════ */
function quickQuoteFromTemplate(bomId) {
  var t = DB.boms.find(function(b){return b.id===bomId;});
  if (!t) return;
  newQuote();
  addEmptyBOM();
  if (BLD.boms.length === 0) BLD.boms.push(newBomEntry(t.n));
  var bom = BLD.boms[BLD.activeBom||0];
  if (bom) {
    bom.name = t.n;
    bom.specs = t.specs||'';
    bom.items = JSON.parse(JSON.stringify(t.items||[]));
    bom.margin = t.margin||BLD.margin;
  }
  BLD.title = t.n;
  go('build');
  toast('✓ Quick quote from: ' + t.n);
}

function cloneQuote(qid) {
  var q = DB.quotes.find(function(x){return x.id==qid;});
  if (!q) return;
  newQuote();
  BLD.customer  = q.customer || '';
  BLD.project   = q.project  || '';
  BLD.site      = q.site     || '';
  BLD.title     = q.title    || '';
  BLD.margin    = q.margin   || 20;
  BLD.freight   = q.freight  || 0;
  BLD.other     = q.other    || 0;
  BLD.gst       = q.gst      || false;
  BLD.discount  = q.discount || 0;
  BLD.terms     = q.terms    || BLD.terms;
  BLD.delivery  = q.delivery || BLD.delivery;
  BLD.validity  = q.validity || BLD.validity;
  BLD.boms       = JSON.parse(JSON.stringify(q.boms||[]));
  BLD.boms.forEach(function(b){ b.id = uid(); b.specs = b.specs||''; b.items = JSON.parse(JSON.stringify(b.items||[])); });
  BLD.step       = (BLD.boms.length > 0) ? 2 : 1;
  BLD.qno = autoQno();
  undoReset();
  go('build');
  log('Cloned '+q.qno+' \u2192 '+BLD.qno);
  toast('✓ Cloned '+q.qno+' \u2192 '+BLD.qno);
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




/* ── NEW THEME EDITOR HELPER FUNCTIONS ─────────────────────────── */

function teShadow(varName, blur) {
  var b = +blur;
  var alpha = b === 0 ? 0 : 0.06 + (b/80)*0.12;
  var alpha2 = b === 0 ? 0 : 0.04 + (b/80)*0.08;
  var val;
  if (b === 0) {
    val = 'none';
  } else if (varName === '--sh') {
    val = '0 1px '+b+'px rgba(0,0,0,'+alpha.toFixed(2)+'),0 1px '+Math.max(2,Math.round(b/2))+'px rgba(0,0,0,'+alpha2.toFixed(2)+')';
  } else if (varName === '--sh2') {
    val = '0 4px '+b+'px rgba(0,0,0,'+alpha.toFixed(2)+'),0 2px '+Math.max(4,Math.round(b/3))+'px rgba(0,0,0,'+alpha2.toFixed(2)+')';
  } else {
    val = '0 8px '+b+'px rgba(0,0,0,'+alpha.toFixed(2)+'),0 2px '+Math.max(6,Math.round(b/4))+'px rgba(0,0,0,'+alpha2.toFixed(2)+')';
  }
  document.documentElement.style.setProperty(varName, val);
}

function teFontSet(varName, val) {
  document.documentElement.style.setProperty(varName, val);
}

function teFontSize(px) {
  document.documentElement.style.fontSize = px + 'px';
}

function teAnimSpeed(speed) {
  var root = document.documentElement;
  if (speed === 'none') {
    root.style.setProperty('--ease', 'linear');
    document.body.style.setProperty('--anim-scale', '0');
    // Inject speed override
    var existing = document.getElementById('te-anim-override');
    if (!existing) {
      var s = document.createElement('style');
      s.id = 'te-anim-override';
      s.textContent = '*,*::before,*::after{transition-duration:.01ms!important;animation-duration:.01ms!important}';
      document.head.appendChild(s);
    }
  } else {
    var existing2 = document.getElementById('te-anim-override');
    if (existing2) existing2.remove();
    var scales = {fast:'0.75', normal:'1', slow:'1.5'};
    var scale = scales[speed] || '1';
    // Apply scale to all transitions via CSS variable
    var tScale = +scale;
    root.style.setProperty('--ease', tScale < 1 ? 'cubic-bezier(.25,.46,.45,.94)' : 'cubic-bezier(.16,1,.3,1)');
  }
  toast('Animation: ' + speed);
}

function teToggleDark() {
  var s = getComputedStyle(document.documentElement);
  var bg = s.getPropertyValue('--bg').trim();
  var isLight = true;
  if (bg.startsWith('rgb')) {
    var m = bg.match(/\d+/g);
    if (m) {
      var lum = (0.299*+m[0] + 0.587*+m[1] + 0.114*+m[2]) / 255;
      isLight = lum > 0.5;
    }
  } else if (bg.startsWith('#')) {
    var r2=parseInt(bg.slice(1,3),16), g2=parseInt(bg.slice(3,5),16), b2=parseInt(bg.slice(5,7),16);
    var lum2 = (0.299*r2 + 0.587*g2 + 0.114*b2) / 255;
    isLight = lum2 > 0.5;
  }
  // Swap to dark/light
  if (isLight) {
    setTh('dark');
    document.querySelectorAll('.tp-tab').forEach(function(el){ el.classList.remove('on'); });
    toast(' Switched to Dark mode');
  } else {
    setTh('warm');
    document.querySelectorAll('.tp-tab').forEach(function(el){ el.classList.remove('on'); });
    toast('Switched to Warm mode');
  }
  setTimeout(populateEditor, 80);
}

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



function deleteCustomer(id){if(confirm('Remove this customer?')){DB.customers=DB.customers.filter(function(c){return c.id!==id;});persistDB();go('customers');}}
function openInvoice(id){var inv=DB.invoices.find(function(i){return i.id===id;});if(inv)openMo('Invoice Details','<pre>'+JSON.stringify(inv,null,2)+'</pre>');}
function markInvoicePaid(id){var inv=DB.invoices.find(function(i){return i.id===id;});if(inv){inv.status='paid';persistDB();go('invoices');toast('Invoice marked as paid');}}
