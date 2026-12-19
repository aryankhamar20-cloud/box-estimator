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
  if(!_userCan('manage_users')) return '<div class="fin"><div class="o_view_nocontent"><div class="o_view_nocontent_title">Admin access required</div></div></div>';
  if(_serverMode() && typeof serverCompaniesPage==='function') return serverCompaniesPage();      // server mode: list, create, rename, archive, restore, switch (js/session.js)
  var srv=false;
  var cards=COMPANIES.map(function(c){
    var isA=c.id===CURRENT_COMPANY_ID && !c.archived;
    var ini=SafeUI.initials(c.name);
    return '<div class="company-card'+(isA?' active':'')+(c.archived?' op60':'')+'" data-cid="'+esc(c.id)+'">'
      +'<div class="company-avatar">'+esc(ini)+'</div>'
      +'<div style="flex:1;min-width:0">'
        +'<div class="fw7 tx-md">'+esc(c.name)+'</div>'
        +'<div class="tx-xs tx-m">'+esc(c.tagline||'')+(c.gstin?' &middot; GST: '+esc(c.gstin):'')+(c.archived?' &middot; <b>archived</b>':'')+'</div>'
      +'</div>'
      +'<div class="act-btns">'
        +(c.archived?(srv?'':'<button class="btn btn-secondary" data-cid="'+esc(c.id)+'" onclick="restoreCompany(this.dataset.cid)">Restore</button>'):(isA?'<span class="badge badge-primary" data-info="">Active</span>':'<button class="btn btn-secondary" data-cid="'+esc(c.id)+'" onclick="switchCompany(this.dataset.cid)">Switch</button>'))
        +(srv?'':'<button type="button" class="btn btn-secondary ux-ico" title="Edit '+esc(c.name)+'" aria-label="Edit '+esc(c.name)+'" data-cid="'+esc(c.id)+'" onclick="openEditCompany(this.dataset.cid)">'+svgIcon('edit')+'</button>')
        +(!srv&&!c.archived&&activeCompanies().length>1?'<button type="button" class="btn btn-secondary btn-text-danger ux-ico" title="Archive '+esc(c.name)+'" aria-label="Archive '+esc(c.name)+'" data-cid="'+esc(c.id)+'" onclick="removeCompany(this.dataset.cid)">'+svgIcon('void')+'</button>':'')
      +'</div></div>';
  }).join('');
  return '<div class="fin">'
    +'<div class="pgt-sub mb3">'+(COMPANIES.length>activeCompanies().length?activeCompanies().length+' active, '+(COMPANIES.length-activeCompanies().length)+' archived':activeCompanies().length+' compan'+(activeCompanies().length===1?'y':'ies'))+'</div>'
    +(srv?'':lhTools('<button class="btn btn-primary" onclick="openAddCompanyForm()">'+(typeof svgIcon==='function'?svgIcon('plus',14):'')+'Add company</button>'))
    +'<div style="margin-bottom:16px">'+cards+'</div>'
    +'</div>';
}
function openAddCompanyForm() { _openCompanyModal(null); }
function openEditCompany(cid) { var c=COMPANIES.find(function(x){return x.id===cid;})||null; _openCompanyModal(c); }
function _openCompanyModal(c) {
  if(_serverMode()){ if(typeof serverCompanyModal==='function') serverCompanyModal(c); return; }       // server mode: js/session.js
  if(!_userCan('delete_company')){ toast('Only an admin can add or edit companies.','warning'); return; }   // checked here as well as in the page: the function can be called from anywhere
  openMo('co-mo', c?'Edit company':'Add company',
    '<div class="mo-field-group co-2col">'
    +'<div class="mo-section-hdr">Company information</div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Company name</span><div class="mo-field-val"><input id="cof-name" value="'+(c?esc(c.name):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Tagline</span><div class="mo-field-val"><input id="cof-tagline" value="'+(c?esc(c.tagline||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Address</span><div class="mo-field-val"><input id="cof-address" value="'+(c?esc(c.address||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Phone</span><div class="mo-field-val"><input id="cof-phone" value="'+(c?esc(c.phone||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Email</span><div class="mo-field-val"><input id="cof-email" type="email" value="'+(c?esc(c.email||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">GSTIN</span><div class="mo-field-val"><input id="cof-gstin" placeholder="22AAAAA0000A1Z5" value="'+(c?esc(c.gstin||''):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Quote prefix</span><div class="mo-field-val"><input id="cof-qpfx" style="width:80px" maxlength="4" value="'+(c?esc(c.quotePrefx||'Q'):'Q')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Website</span><div class="mo-field-val"><input id="cof-web" value="'+(c?esc(c.website||''):'')+'"></div></div>'
    +'</div>',
    function(){
      if(!_userCan('delete_company')){ toast('Only an admin can add or edit companies.','warning'); return; }
      var name=(document.getElementById('cof-name')||{}).value||'';
      if(!name.trim()){toast('Type the company name, then press Save.','warning');return;}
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
/* Server mode (Phase 3): real login + the /api server (js/store.js, js/session.js). In local mode (developer PC) the PIN prototype below is used. */
function _serverMode() { return typeof Store !== 'undefined' && Store && Store.mode === 'server'; }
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
/* Optional development extension point: js/dev-hooks.js defines window.__dev on a developer PC only; it is never deployed, so in production every
   hook is absent (no sample data, no dev administrator). */
function _devHook(name) { try { var d = window.__dev; return d && typeof d[name] === 'function' ? d[name].bind(d) : null; } catch (e) { return null; } }
function _saveCompanies() { if (_serverMode()) return true; return lsWrite('ms_companies', JSON.stringify(COMPANIES), 'the company list'); }   // server mode: the list belongs to the server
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
  /* the "last company" memory may point at a company that no longer exists (e.g. the company list was rebuilt): forget it */
  try { var _lc=localStorage.getItem('ms_last_company'); if(_lc && !act.some(function(c){return c.id===_lc;})) localStorage.removeItem('ms_last_company'); } catch(e){}
}
function _saveUsers() { if (_serverMode()) return true; return lsWrite('ms_users', JSON.stringify(USERS), 'the user list'); }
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
  var _devAdmin = _devHook('adminAllowed');
  if (_usersState==='absent' && _devAdmin && _devAdmin()) {
    // local development only (the dev hooks are never deployed): a PIN-less admin so the app can be opened with _completeLogin(USERS[0])
    USERS = [{id:'u1',name:'Dev Admin',role:'admin',pin:'',companyIds:[activeCompanies()[0].id],avatar:'D',color:'#714B67',dev:true}];
    if (_saveUsers()) _usersState = 'ok';
  }
  // production: USERS stays empty and the login screen shows the first-run setup (only when the list is absent)
}
function _restoreSidebarState(){
  try{var c=localStorage.getItem("ms_sidebar_collapsed");if(c==="1"){var s=document.getElementById("side");if(s)s.classList.add("collapsed");_syncSideToggle();}}catch(e){}
}
/* Companies the user may open: every active company for an admin, otherwise the active ones listed in user.companyIds. */
function _allowedCompanyIds(user) {
  if (!user || typeof user!=='object') return [];
  var act = activeCompanies().map(function(c){return c.id;});
  if (user.server===true) { var srv = Array.isArray(user.companyIds) ? user.companyIds : []; return act.filter(function(id){ return srv.indexOf(id)>=0; }); }   // server: the list the server sent (an admin gets every company in it)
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
  if (typeof pmOnlyMissing!=='undefined') { pmOnlyMissing=false; pmCat=null; pmLimit=PM_PAGE; }
  if (typeof brandNoPrice!=='undefined') { brandNoPrice=false; prodNoPrice=false; }
  if (typeof _plWarn!=='undefined') _plWarn='';
  if (typeof brandSearch!=='undefined') { brandSearch=''; brandCatFilter=''; prodSearch=''; prodCatFilter=''; prodLimit=PROD_PAGE; }
  if (typeof _bomTagFilter!=='undefined') _bomTagFilter='';
  if (typeof _bomAttrFilter!=='undefined') _bomAttrFilter='';
  if (typeof bomSearch!=='undefined') bomSearch='';
  if (typeof tmplSearch!=='undefined') tmplSearch='';
  if (typeof BomFilters!=='undefined') BomFilters.clear();
  if (typeof _plFilter!=='undefined') { _plFilter=''; _plCat=''; _plBrand=''; _plPriceMin=''; _plPriceMax=''; _plSel=new Set(); _plLimit=PL_PAGE; }
  if (typeof custSearch!=='undefined') { custSearch=''; custTypeFilter=''; custShowArchived=false; }
  if (typeof qFilter!=='undefined') { qFilter='all'; qSearch=''; qPage=0; qDue=''; }
  if (typeof qShowVoid!=='undefined') qShowVoid=false;
  if (typeof purSearch!=='undefined') { purSearch=''; purFilter='all'; purShowVoid=false; }
  if (typeof bulkClearAll==='function') bulkClearAll();
}
/* A dialog, the notes panel or a search overlay belongs to the company / user that opened it: close them before either changes. */
function _closeOverlays() {
  ['closeMo','closeNotes','closeCmdPal','closeOdooSearch'].forEach(function(fn){ try { if (typeof window[fn]==='function') window[fn](); } catch(e){} });
}
function switchCompany(cid) {
  if (cid===CURRENT_COMPANY_ID) { closeCompanyDropdown(); return; }
  var target = COMPANIES.find(function(c){return c.id===cid;});
  if (!target) { closeCompanyDropdown(); toast('You do not have access to that company.', 'warning'); return; }      // unknown here = not one of this user's companies
  if (target.archived) { toast('That company is archived.', 'warning'); return; }
  if (!_canOpenCompany(cid)) { closeCompanyDropdown(); toast('You do not have access to that company.', 'warning'); return; }
  if (coAskUnsaved(function(){ switchCompany(cid); })) { closeCompanyDropdown(); return; }
  if (persistDB()===false || persistCO()===false) {
    askConfirm('The current company could not be saved (storage problem). Switch anyway and lose unsaved changes?', {title:'Switch company', okLabel:'Switch anyway', danger:true}, function(){ _switchNow(cid); });
    return;
  }
  _switchNow(cid);
}
/* server mode: the server must accept the switch first (it holds the active company of the session), then the screen follows */
function _switchNow(cid) { if (_serverMode() && typeof serverSwitchCompany === 'function') serverSwitchCompany(cid); else _doSwitchCompany(cid); }
function _doSwitchCompany(cid) {
  _closeOverlays();
  var _kept = _stashBuilder();            // an unsaved estimate goes to THIS company's draft slot before the company changes
  CURRENT_COMPANY_ID = cid;
  _lastCompanySet(cid);
  loadCoFromCompany(cid); restoreDB();
  _loadServerData();                       // server mode: read the new company's server data
  _resetBuilder();                         // nothing of the old company's estimate, counters or autosave survives
  resetPageState();                        // nor its list filters and selections
  _draftChecked = false; setTimeout(checkDraftRestore, 600);   // offer this company's own saved draft, if any
  _updateHeaderUser();                     // the company name in the header and the tick in the switcher follow the switch
  go('dash'); closeCompanyDropdown();
  var cn=(COMPANIES.find(function(c){return c.id===cid;})||{}).name||cid;
  toast('Switched to '+cn + (_kept ? ' (unsaved quote kept as a draft in the previous company)' : ''), _kept ? 4500 : 2000);
}
function loadCoFromCompany(cid) {
  _coUnsaved = false;   // the form is filled again from what is saved
  var c=COMPANIES.find(function(c){return c.id===cid;})||{};
  if (!window._CO_DEFAULTS) window._CO_DEFAULTS = JSON.parse(JSON.stringify(CO));
  Object.keys(window._CO_DEFAULTS).forEach(function(k){ CO[k]=window._CO_DEFAULTS[k]; });   // nothing of the previous company survives
  ['website','bankName','bank','ifsc','upi','city','gstin','logoData'].forEach(function(k){ CO[k]=''; });
  CO.name=c.name||'Company'; CO.tagline=c.tagline||''; CO.address=c.address||'';
  CO.phone=c.phone||''; CO.email=c.email||''; CO.gstin=c.gstin||''; CO.logoData=c.logoData||'';
  /* server mode (js/srv-masters.js): the profile is the company's settings on the server (+ browser-only display preferences); the local ms_c<id>_co blob is not used */
  if (_serverMode() && typeof MastersSrv!=='undefined') { MastersSrv.coForCompany(cid); if (!CO.name) CO.name=c.name||'Company'; return; }
  var res = readJSONKey(_ckey('co'));
  if (res.ok && res.value && typeof res.value==='object') {
    var _stale = false;
    Object.keys(res.value).forEach(function(k){
      if (CO_REMOVED_KEYS.indexOf(k)>=0) { _stale = true; return; }
      if (SU.DANGEROUS_KEYS[k] || k==='logoData') return;
      CO[k]=res.value[k];
    });
    /* an older profile has ONE bank field (name and account together): it becomes the bank name, the account field starts empty */
    if (typeof res.value.bankName!=='string' && typeof res.value.bank==='string' && res.value.bank) { CO.bankName=res.value.bank; CO.bank=''; }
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
  if (_serverMode() && typeof MastersSrv!=='undefined') return MastersSrv.persistCO();      // browser-only preferences now; the Settings page also sends the GST rate to the server
  if (typeof isTabStale === 'function' && isTabStale()) return false;     // another tab saved newer data: this tab must not write (banner shown)
  var ok = lsWrite(_ckey('co'), JSON.stringify(_coRecord()), 'the company profile');
  return _saveLogoIfChanged() && ok;
}
function addCompany(name,tagline) {
  if(_serverMode()){ if(typeof serverCompanyModal==='function') serverCompanyModal(null); return null; }      // server mode: the company is created by the server through a dialog (js/session.js)
  if(!_userCan('delete_company')){toast('Only an admin can add a company.','warning');return null;}
  var id=SU.uuid();
  var c={id:id,name:name||'New Company',tagline:tagline||'',address:'',phone:'',email:'',gstin:'',logoData:''};
  COMPANIES.push(c); _saveCompanies(); return c;
}
function removeCompany(cid) {
  if(_serverMode()){ if(typeof serverArchiveCompany==='function') serverArchiveCompany(cid); return; }      // server mode: archive through the server (js/session.js)
  if(!_userCan('delete_company')){toast('Only an admin can remove a company.','warning');return;}
  var c = COMPANIES.find(function(x){return x.id===cid;}); if (!c) return;
  if (activeCompanies().length<=1 && !c.archived) { toast('Cannot remove the last company.','warning'); return; }
  var affected = USERS.filter(function(u){ return (u.companyIds||[]).indexOf(cid)>=0; }).length;
  window._rcId = cid;
  openDlg('Archive company "'+c.name+'"',
    '<div class="alert alert-info"><div>The company is <b>archived, not deleted</b>: its quotes, customers, prices and settings stay stored in this browser and it can be restored. It disappears from the company switcher and is removed from '+affected+' user'+(affected===1?'':'s')+'.</div></div>'+
    '<div style="margin-top:12px"><span class="form-label">Type the company name to confirm</span><input id="rc-confirm" aria-label="Type the company name to confirm" placeholder="'+esc(c.name)+'" autocomplete="off"></div>',
    function(){
      var cc = COMPANIES.find(function(x){return x.id===window._rcId;}); if (!cc) return;
      if ((document.getElementById('rc-confirm').value||'').trim()!==cc.name.trim()) { toast('The name does not match.','warning'); return; }
      cc.archived = true; cc.archivedAt = new Date().toISOString();
      /* remember who belonged to it, so Restore can put them back (Q3-13f) */
      cc.archivedMembers = USERS.filter(function(u){ return (u.companyIds||[]).indexOf(cc.id)>=0; }).map(function(u){ return u.id; });
      USERS.forEach(function(u){ u.companyIds=(u.companyIds||[]).filter(function(x){return x!==cc.id;}); });
      _saveCompanies(); _saveUsers(); closeMo();
      if (CURRENT_COMPANY_ID===cc.id) switchCompany(activeCompanies()[0].id); else { _updateHeaderUser(); go('companies'); }
      toast('Company archived. Restore it from the Companies page.',5000,'success');
    }, { ok:'Archive company', width:'480px', tall:false });
}
function restoreCompany(cid) {
  if(_serverMode()){ if(typeof serverRestoreCompany==='function') serverRestoreCompany(cid); return; }      // server mode: restore through the server (js/session.js)
  if(!_userCan('delete_company')){toast('Only an admin can restore a company.','warning');return;}
  var c = COMPANIES.find(function(x){return x.id===cid;}); if (!c) return;
  var back=[];
  (Array.isArray(c.archivedMembers)?c.archivedMembers:[]).forEach(function(uid_){
    var u=USERS.find(function(x){return x.id===uid_;});
    if(u){ if(!Array.isArray(u.companyIds)) u.companyIds=[]; if(u.companyIds.indexOf(c.id)<0){ u.companyIds.push(c.id); back.push(u.name); } }
  });
  c.archived=false; delete c.archivedAt; delete c.archivedMembers; _saveCompanies(); if(back.length) _saveUsers(); _updateHeaderUser(); go('companies');
  toast(back.length?'Company restored. '+back.length+' user'+(back.length===1?'':'s')+' got access again ('+back.slice(0,4).join(', ')+(back.length>4?' +'+(back.length-4)+' more':'')+'). Change this on the Users page.':'Company restored. Add users to it on the Users page.',7000,'success');
}
function closeCompanyDropdown() { var d=document.getElementById('co-dd'); if(d) d.style.display='none'; }
function toggleCompanyDropdown() {
  var d=document.getElementById('co-dd'); if(!d) return;
  var vis=d.style.display==='block'; d.style.display=vis?'none':'block';
  if(!vis){setTimeout(function(){document.addEventListener('click',function _cdd(){d.style.display='none';document.removeEventListener('click',_cdd);},{once:true});},10);}
}
function _saveSession() { if (_serverMode()) return; try{localStorage.setItem('ms_session',JSON.stringify({uid:(CURRENT_USER||{}).id,cid:CURRENT_COMPANY_ID}));}catch(e){} }   // server mode: the session is the server's HttpOnly cookie, nothing is kept here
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
  if(action.indexOf('.')>0) {         /* a per-box code ('price.edit', 'quote.restore' ...): the server's box list decides; a server that sent none = no extra restriction (the nine codes still apply) */
    var _bx=(typeof Store!=='undefined' && Store && Store.session) ? Store.session.perms : null;
    return !CURRENT_USER.server || !Array.isArray(_bx) || _bx.indexOf(action)>=0;
  }
  if(CURRENT_USER.server===true && Array.isArray(CURRENT_USER.permissions)) return CURRENT_USER.permissions.indexOf(action)>=0;   // server mode: the server's own list decides (fails closed)
  var role=CURRENT_USER.role||'user';
  if(action==='view_cost') return role==='admin'||role==='manager';
  if(role==='admin') return true;
  /* manager: edits masters (edit_masters) and customers, sees cost; only the admin deletes masters / customers (delete_masters), manages users and companies */
  if(role==='manager') return action!=='manage_users'&&action!=='delete_company'&&action!=='delete_masters'&&action!=='edit_profile';   // edit_profile = the Company Profile page: admin only
  /* role 'user': can view and quote, never sees cost price, markup or cost totals (D-COST). 'view_cost' is admin/manager only. */
  return action==='view'||action==='quote';
}
/* Server mode: nothing of the company that was open stays in the page after sign-out or when the session ended (lists, prices, profile, dashboard
   figures, the screen behind the login). The next person gets their own data from the server (QA-1 2026-10-16). */
function _wipeSessionMemory() {
  try { if (typeof Store !== 'undefined' && Store.invalidate) Store.invalidate(); } catch (e) { /* ignore */ }
  try { _resetDBCollections(); _blankServerKeys(); } catch (e) { /* ignore */ }
  try {
    if (window._CO_DEFAULTS) Object.keys(window._CO_DEFAULTS).forEach(function (k) { CO[k] = window._CO_DEFAULTS[k]; });
    ['name','tagline','address','phone','email','website','bankName','bank','ifsc','upi','city','gstin','logoData'].forEach(function (k) { CO[k] = ''; });
  } catch (e) { /* ignore */ }
  try { if (typeof SrvSales !== 'undefined' && SrvSales.wipe) SrvSales.wipe(); } catch (e) { /* ignore */ }
  try { if (typeof MastersSrv !== 'undefined' && MastersSrv.wipe) MastersSrv.wipe(); } catch (e) { /* ignore */ }
  try { var cnt = document.getElementById('cnt'); if (cnt) cnt.innerHTML = ''; } catch (e) { /* ignore */ }
  try { ['tbar-flt', 'tbar-acts'].forEach(function (id) { var el = document.getElementById(id); if (el) el.innerHTML = ''; }); _lhOpen = ''; } catch (e) { /* ignore */ }
}
function userLogout() {
  if (coAskUnsaved(function(){ userLogout(); })) return;
  _coUnsaved = false;                      // signed out: typed Company Profile text is gone with the session
  _stashBuilder();                         // an unsaved estimate stays as a draft; the next user starts clean
  _resetBuilder();
  _draftChecked = false;
  _closeOverlays();
  CURRENT_USER=null;
  try{localStorage.removeItem('ms_session');}catch(e){}
  var app=document.getElementById('app'); if(app) app.style.display='none';
  if (_serverMode()) {
    _wipeSessionMemory();
    /* the half-done estimate is saved on the server first (then its local copy is removed); only then the session is ended */
    var settled = (typeof SrvSales !== 'undefined' && SrvSales.draftSettled) ? SrvSales.draftSettled() : Promise.resolve();
    var finish = function () { if (typeof serverSignOut === 'function') serverSignOut(); showLoginScreen(); };      // tell the server (the session cookie dies there)
    settled.then(finish, finish);
    return;
  }
  showLoginScreen();
}
/* the company a person used last: remembered PER PERSON in server mode ("<person>|<company>"), so the next person on this browser does not start in it */
function _lastCompanyGet(uid) {
  var raw = ''; try { raw = localStorage.getItem('ms_last_company') || ''; } catch (e) { return ''; }
  if (!_serverMode()) return raw;
  var i = raw.indexOf('|');
  return (i > 0 && uid && raw.slice(0, i) === String(uid)) ? raw.slice(i + 1) : '';
}
function _lastCompanySet(cid) {
  var uid = CURRENT_USER && CURRENT_USER.id;
  try { localStorage.setItem('ms_last_company', (_serverMode() && uid) ? (uid + '|' + cid) : cid); } catch (e) { /* ignore */ }
}
function toggleUserMenu() {
  var m=document.getElementById('user-menu'); if(!m) return;
  var vis=m.style.display==='block'; m.style.display=vis?'none':'block';
  if(!vis){                                  /* phone: the menu and the left drawer are never open together */
    var _sd=document.getElementById('side'), _nb=document.getElementById('nav-toggle'), _ov=document.getElementById('nav-overlay');
    if(_sd&&_sd.classList.contains('nav-open')){ _sd.classList.remove('nav-open'); if(_nb) _nb.setAttribute('aria-expanded','false'); if(_ov) _ov.style.display='none'; }
  }
  if(!vis){setTimeout(function(){document.addEventListener('click',function _udd(){m.style.display='none';document.removeEventListener('click',_udd);},{once:true});},10);}
}
function showLoginScreen() {
  var app=document.getElementById('app'); if(app) app.style.display='none';
  if (_serverMode() && typeof showServerLogin === 'function') { showServerLogin(''); return; }     // real email + password login (js/session.js); no PIN in server mode
  var ls=document.getElementById('auth-screen');
  if(ls){ls.style.display='grid';_renderLoginUsers();return;}
  var el=document.createElement('div'); el.id='auth-screen'; el.className='o_auth';
  el.style.cssText='position:fixed;inset:0;z-index:9999;overflow:auto;';
  el.innerHTML='<div class="o_auth_card">'
    +'<div class="o_auth_brand"><img class="o_auth_logo" src="icons/my-solar-logo.png" alt="MY SOLAR">'
    +'<h1 class="o_auth_app">Box Estimator</h1><p class="o_auth_sub">Quotes \u00b7 Product orders \u00b7 Price lists</p></div>'
    +'<span class="form-label">Choose your account</span>'
    +'<div id="login-users" role="group" aria-label="Choose your account"></div>'
    +'<div id="login-pin-section" style="display:none">'
    +'<div class="o_auth_field"><label class="form-label" for="login-pin">PIN for <b id="login-pin-name"></b></label>'
    +'<input type="password" id="login-pin" maxlength="8" placeholder="&#8226;&#8226;&#8226;&#8226;" class="form-control" autocomplete="current-password" onkeydown="if(event.keyCode===13)doLogin()">'
    +'<div id="login-err" class="alert alert-danger" role="alert" style="display:none">Incorrect PIN.</div></div>'
    +'<button class="btn btn-primary" onclick="doLogin()">Log in</button>'
    +'</div>'
    +'</div>';
  document.body.appendChild(el);
  _renderLoginUsers();
}
var _loginSelectedUser=null;
function _renderFirstRun(c) {
  var ps=document.getElementById('login-pin-section'); if(ps) ps.style.display='none';
  c.innerHTML='<div class="alert alert-info" style="margin-bottom:10px">First-time setup: create the administrator account. Choose a PIN of 4 to 8 digits and keep it safe.</div>'
    +'<label class="o-login-lbl" for="fr-name">Your name</label><input id="fr-name" autocomplete="off" maxlength="60">'
    +'<label class="o-login-lbl" for="fr-pin" style="margin-top:8px">PIN (4-8 digits)</label><input id="fr-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password">'
    +'<label class="o-login-lbl" for="fr-pin2" style="margin-top:8px">Repeat PIN</label><input id="fr-pin2" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" onkeydown="if(event.keyCode===13)createFirstAdmin()">'
    +'<div id="fr-err" class="fr-err" style="display:none"></div>'
    +'<button type="button" class="btn btn-primary" style="margin-top:10px;width:100%" onclick="createFirstAdmin()">Create administrator</button>';
}
/* The user list exists in this browser but cannot be used (damaged, unreadable or emptied). Never offer a new administrator here:
   that would let anybody who can break the list take over the app. Offer the safety copy instead. */
function _renderUsersUnreadable(c) {
  var ps=document.getElementById('login-pin-section'); if(ps) ps.style.display='none';
  var n=_usersSafetyCopies().length;
  c.innerHTML='<div class="alert alert-info" style="margin-bottom:10px"><b>User list could not be read.</b> '
    +'The saved list of users in this browser is damaged or empty, so nobody can log in. No new administrator can be created here.'
    +(n?' A safety copy of the damaged list was kept ('+Safe.num(n,0)+' found).':' No safety copy was found in this browser.')+'</div>'
    +(n?'<button type="button" class="btn btn-primary" style="width:100%" onclick="restoreUsersFromSafetyCopy()">Restore from safety copy</button>'
        :'<div class="tx-sm tx-m">Ask the administrator or the developer to restore the user list. Do not clear the site data of this browser.</div>')
    +'<div id="fr-err" class="fr-err" style="display:none"></div>';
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
  if (_serverMode()) return;
  var er=document.getElementById('fr-err');
  function bad(m){ if(er){er.textContent=m;er.style.display='block';} else toast(m,6000,'error'); }
  var copies=_usersSafetyCopies();
  for (var i=0;i<copies.length;i++) {
    var raw=null; try { raw=localStorage.getItem(copies[i].key); } catch(e){}
    var list=_salvageUsers(raw);
    if (!list.length) continue;
    if (!list.some(function(u){return u.role==='admin';})) continue;      // a list without an administrator cannot be managed
    USERS=list;
    if (!_saveUsers()) { USERS=[]; return bad('The user was not saved: this browser storage is full or blocked. Free some space, then try again.'); }
    _usersState='ok';
    toast('Restored '+list.length+' user'+(list.length===1?'':'s')+' from the safety copy.',6000,'success');
    _renderLoginUsers();
    return;
  }
  bad('No usable administrator was found in the safety copies.');
}
function createFirstAdmin() {
  if (_serverMode()) return;                  // server mode: the first administrator is created by the owner in the database, never in the browser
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
  if(!_saveUsers()){ USERS=[]; return bad('The user was not saved: this browser storage is full or blocked. Free some space, then try again.'); }
  _usersState='ok';
  _completeLogin(USERS[0]);
}
function _renderLoginUsers() {
  var c=document.getElementById('login-users'); if(!c) return;
  if(!USERS.length){ if(_usersState==='absent') _renderFirstRun(c); else _renderUsersUnreadable(c); return; }
  c.innerHTML=USERS.map(function(u){
    var ini=SafeUI.initials(u.name), col=Safe.css(u.color);
    return '<button type="button" class="lu-card" data-uid="'+esc(u.id)+'" onclick="selectLoginUser(this.dataset.uid)">'
      +'<span class="lu-av"'+(col?' data-parity-allow style="background:'+col+'"':'')+'>'+esc(ini)+'</span>'
      +'<span class="lu-name">'+esc(u.name)+'</span>'
      +'<span class="lu-role">'+esc(SafeUI.role(u.role))+'</span></button>';
  }).join('');
}
function selectLoginUser(uid) {
  if (_serverMode()) return;
  _loginSelectedUser=USERS.find(function(u){return u.id===uid;})||null; if(!_loginSelectedUser) return;
  document.querySelectorAll('.lu-card').forEach(function(c){ var on=c.dataset.uid===uid; c.classList.toggle('sel',on); c.setAttribute('aria-pressed',String(on)); });   // selected account highlight
  if(!_loginSelectedUser.pin){_completeLogin(_loginSelectedUser);return;}
  var ps=document.getElementById('login-pin-section'); var pn=document.getElementById('login-pin-name');
  var pi=document.getElementById('login-pin'); var er=document.getElementById('login-err');
  if(ps) ps.style.display='block'; if(pn) pn.textContent=_loginSelectedUser.name;
  if(pi){pi.value='';pi.removeAttribute('aria-invalid');pi.focus();} if(er) er.style.display='none';
}
function doLogin() {
  if (_serverMode()) return;
  if(!_loginSelectedUser){toast('Select a user first.','warning');return;}
  var pin=(document.getElementById('login-pin')||{}).value||'';
  if(_loginSelectedUser.pin&&pin!==_loginSelectedUser.pin){
    var er=document.getElementById('login-err'); if(er){er.style.display='block';er.textContent='Incorrect PIN. Try again.';} var bad=document.getElementById('login-pin'); if(bad&&bad.setAttribute) bad.setAttribute('aria-invalid','true'); return;
  }
  _completeLogin(_loginSelectedUser);
}
/* Server mode: after restoreDB() put the local blob in place, Store.loadAll() reads every entity a job moved to the server into DB.*
   (loaders are registered with Store.registerLoader), then the open list page is drawn again. Local mode: nothing to do. */
function _loadServerData() {
  if (typeof Store === 'undefined' || Store.mode !== 'server' || typeof Store.loadAll !== 'function') return Promise.resolve();
  return Store.loadAll().then(function () {
    if (CURRENT_USER && typeof go === 'function' && typeof PAGE === 'string' && PAGE && PAGE !== 'build') { try { go(PAGE); } catch (e) { /* the page redraws on the next navigation */ } }
  }).catch(function () { /* the store already showed the error */ });
}
function _completeLogin(user) {
  if(!user || typeof user!=='object') return;
  user.role=SafeUI.role(user.role);                          // an unknown role value is a plain user
  var allowed=_allowedCompanyIds(user);                       // admin: every active company; others: their own
  /* nobody is logged in until the company checks pass: CURRENT_USER stays as it was when this returns early */
  if(!allowed.length){ toast('No company is assigned to this user. Ask an administrator.', 6000, 'error'); return; }
  var lc=_lastCompanyGet(user.id);
  if(allowed.indexOf(CURRENT_COMPANY_ID)<0) CURRENT_COMPANY_ID=(allowed.indexOf(lc)>=0)?lc:allowed[0];
  CURRENT_USER=user;
  _saveSession();
  loadCoFromCompany(CURRENT_COMPANY_ID); restoreDB();
  _loadServerData();                         // server mode: the entities moved to the server are read now (Store.registerLoader)
  _resetBuilder();
  var ls=document.getElementById('auth-screen');
  var _freshSignIn = !!ls && ls.style.display !== 'none' && (!ls.getClientRects || ls.getClientRects().length > 0);      // the person really typed a sign-in; a reload with a live session passes no sign-in screen
  if(ls) ls.style.display='none';
  var app=document.getElementById('app'); if(app) app.style.display='';
  _updateHeaderUser(); go(_bootPage());
  if (_freshSignIn || window._pwChangedNote) toast((window._pwChangedNote ? 'Password changed. ' : '')+'Welcome, '+user.name, window._pwChangedNote ? 3500 : 1500, 'success');
  window._pwChangedNote = false;
  setTimeout(checkDraftRestore, 600);
}
function _updateHeaderCompany() { _updateHeaderUser(); }
// Users / Companies / Settings are admin-only: hide their menu entries for other roles (go() also blocks the pages)
// Left menu on a laptop: « folds it to icons only; the choice is remembered on this computer
function _syncSideToggle() {
  var s = document.getElementById('side'), b = document.getElementById('side-collapse');
  if (!s || !b) return;
  var c = s.classList.contains('collapsed'), label = c ? 'Expand menu' : 'Collapse menu';
  b.innerHTML = Safe.html`${Safe.raw(icon(c ? 'chevright' : 'chevleft'))}`;
  b.title = label; b.setAttribute('aria-label', label); b.setAttribute('aria-expanded', String(!c));
}
function toggleSidebar() {
  var s = document.getElementById('side'); if (!s) return;
  var c = s.classList.toggle('collapsed');
  try { localStorage.setItem('ms_sidebar_collapsed', c ? '1' : '0'); } catch (e) {}
  _syncSideToggle();
}
function _applyRoleMenus() {
  var admin = _userCan('manage_users');
  /* the Activity log button of the title bar: a role the server sends no activity to does not get a button that leads nowhere */
  var actOk = _activityVisible();
  document.querySelectorAll('.hd-btn[onclick="showActivityLog()"]').forEach(function(el){ el.style.display = actOk ? '' : 'none'; });
  // every entry that opens a restricted page (menu item, sidebar button, home tile) follows the role matrix
  ['users','companies','settings','purchase','price','masters','boms','kits','pricelist','profile'].forEach(function(pg){
    var ok = _pageAllowed(pg === 'boms' || pg === 'kits' ? 'masters' : pg);
    document.querySelectorAll('#o-menu .dropdown-item[data-page="'+pg+'"], #sni-'+pg+', .o-home-tile[data-page="'+pg+'"], .o_app[data-app="'+pg+'"], .dropdown[data-pages="'+pg+'"]').forEach(function(el){ el.style.display = ok ? '' : 'none'; });
  });
  // a whole menu (e.g. "Products") disappears when none of its pages is allowed
  document.querySelectorAll('.dropdown[data-pages]').forEach(function(m){
    var pgs = (m.getAttribute('data-pages')||'').split(/\s+/).filter(Boolean);
    if (pgs.length > 1) m.style.display = pgs.some(function(p){ return _pageAllowed(p); }) ? '' : 'none';
  });
  document.querySelectorAll('.nst').forEach(function(h){ if (/^Admin$/i.test(h.textContent.trim())) h.style.display = admin ? '' : 'none'; });
  // the phone drawer's other headings go when none of their pages is allowed
  document.querySelectorAll('.nst').forEach(function(h){
    var t = h.textContent.trim(), pgs = /^Masters$/i.test(t) ? ['price','masters','pricelist'] : /^Settings$/i.test(t) ? ['profile','settings'] : null;
    if (pgs) h.style.display = pgs.some(function(p){ return _pageAllowed(p); }) ? '' : 'none';
  });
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
    var rb=(_serverMode() && CURRENT_USER && CURRENT_USER.role)?'<span class="co-role">'+esc(SafeUI.role(CURRENT_USER.role))+'</span>':'';      // server mode: the role the person has here
    html+='<button type="button" role="menuitemradio" aria-checked="'+(ia?'true':'false')+'" class="o_switch_company_item'+(ia?' is-current':'')+'" data-cid="'+esc(c.id)+'" onclick="switchCompany(this.dataset.cid)">'
        +'<span class="o_switch_company_name">'+esc(c.name)+'</span>'+rb+(ia?'<span class="co-ck" aria-hidden="true">'+icon('check')+'</span>':'')+'</button>';
  });
  if(_userCan('delete_company')){
    html+='<div class="dropdown-divider" role="separator"></div>'
        +'<button type="button" role="menuitem" class="o_switch_company_item co-dd-add" onclick="openAddCompany()">'+icon('plus')+'<span>Add company</span></button>';
  }
  return html;
}
function openAddCompany() {
  closeCompanyDropdown();
  if(!_userCan('delete_company')){toast('Only an admin can add a company.','warning');return;}
  _openCompanyModal(null);        // the same dialog as Companies > Add Company
}
function rManageUsers() {
  if (_serverMode() && _userCan('manage_users') && typeof serverUsersPage === 'function') return serverUsersPage();    // server mode: the user list and its dialogs (js/session.js)
  if (!_userCan('manage_users')) return '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">Admin access required</div><div class="o_nocontent_help">Only an administrator can open this page.</div></div>';
  var rows = USERS.map(function(u){
    var ini = SafeUI.initials(u.name);
    var role = SafeUI.role(u.role);                               // only admin | manager | user is ever shown or used
    return '<tr tabindex="0" role="link" onclick="'+Safe.call('openEditUser',u.id)+'" style="cursor:pointer">'+
      '<td><div class="user-avatar" data-parity-allow style="background:'+(Safe.css(u.color)||'var(--A)')+'">'+esc(ini)+'</div></td>'+
      '<td><div class="fw7">'+esc(u.name)+'</div>'+(u.email?'<div class="tx-xs tx-m">'+esc(u.email)+'</div>':'')+
      '</td>'+
      '<td><span class="badge tx-cap" data-info="">'+esc(role)+'</span></td>'+
      '<td class="tx-sm ph-hide">'+(Array.isArray(u.companyIds)?u.companyIds:[]).map(function(cid){var cx=COMPANIES.find(function(x){return x.id===cid;});return cx?'<span class="badge badge-secondary" data-info="">'+esc(cx.name)+'</span>':esc(cid);}).join(' ')+'</td>'+
      '<td class="td-c ph-hide"><span data-info="" class="badge '+(u.pin?'badge-success':'badge-secondary')+'">'+(u.pin?'PIN Set':'No PIN')+'</span></td>'+
      '<td onclick="event.stopPropagation()" class="td-actions">'+
        '<button type="button" class="btn btn-secondary btn-sm ux-ico" title="Edit '+esc(u.name)+'" aria-label="Edit '+esc(u.name)+'" onclick="event.stopPropagation();'+Safe.call('openEditUser',u.id)+'">'+svgIcon('edit')+'</button>'+
        (USERS.length>1?'<button type="button" class="btn btn-secondary btn-sm text-danger ux-ico" title="Delete user '+esc(u.name)+'" aria-label="Delete user '+esc(u.name)+'" onclick="event.stopPropagation();'+Safe.call('deleteUser',u.id)+'">'+svgIcon('trash')+'</button>':'')+
      '</td>'+
    '</tr>';
  }).join('');
  return '<div class="mod-wrap">'+
    '<div class="pgt-sub mb3">'+USERS.length+' user'+(USERS.length!==1?'s':'')+'</div>'+
    lhTools('<button class="btn btn-primary" onclick="openAddUser()"><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 3v14M3 10h14"/></svg> Add user</button>')+
    '<div class="o_card o_card_flush" style="overflow:hidden"><div class="tbl-scroll">'+
      '<table class="mod-table compact o_list_table"><thead><tr>'+
        '<th scope="col" style="width:44px"><span class="sr-only">Colour</span></th><th scope="col">Name</th><th scope="col" style="width:110px">Role</th>'+
        '<th scope="col" class="ph-hide">Companies</th><th scope="col" style="width:90px" class="td-c ph-hide">PIN</th><th scope="col" style="width:110px"><span class="sr-only">Actions</span></th>'+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
    '</div></div>'+
  '</div>';
}
function _needAdmin(msg) { if (_userCan('manage_users')) return true; toast(msg||'Only an admin can manage users.','warning'); return false; }
function openAddUser(){ if(!_needAdmin()) return; if(_serverMode()){ if(typeof serverAddUser==='function') serverAddUser(); return; } _openUserModal(null);}
function openEditUser(uid){ if(!_needAdmin()) return; if(_serverMode()){ if(typeof serverEditUser==='function') serverEditUser(uid); return; } var u=USERS.find(function(u){return u.id===uid;})||null;_openUserModal(u);}
function _openUserModal(u) {
  if(!_needAdmin()) return;                    // checked here as well: this function can be reached without the page
  if(_serverMode()){ if(u && typeof serverEditUser==='function') serverEditUser(u.id); else if(typeof serverAddUser==='function') serverAddUser(); return; }     // this dialog has a PIN: server mode uses the server dialogs (js/session.js)
  var coOpts=activeCompanies().map(function(c){var ck=(u?((u.companyIds||[]).indexOf(c.id)>=0):(c.id===CURRENT_COMPANY_ID))?'checked':'';   /* a new user starts with the open company only */return '<label class="co-opt"><input type="checkbox" class="form-check-input" value="'+esc(c.id)+'" '+ck+'> '+esc(c.name)+'</label>';}).join('');
  var colors=['#c8700a','#1848a0','#1a7a40','#6b21a8','#0b6960','#c42424'];
  var colorBtns=colors.map(function(c){
    var isSel=u&&u.color===c;
    return '<span class="co-btn'+(isSel?' on':'')+'" data-col="'+Safe.attr(c)+'" data-parity-allow style="background:'+Safe.css(c)+'"></span>';
  }).join('');
  openMo('user-mo',u?'Edit user':'Add user',
    '<div class="mo-field-group">'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Name</span><div class="mo-field-val"><input id="u-name" value="'+(u?esc(u.name):'')+'"></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl req">Role</span><div class="mo-field-val"><select id="u-role"><option value="admin"'+(u&&u.role==='admin'?' selected':'')+'>Admin: full access</option><option value="manager"'+(u&&u.role==='manager'?' selected':'')+'>Manager: no users or companies</option><option value="user"'+(u&&u.role==='user'?' selected':'')+'>User: view and quote only</option></select></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">PIN</span><div class="mo-field-val"><input id="u-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" placeholder="'+(u?'Leave blank to keep the current PIN':'4 to 8 digits')+'" value=""></div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Companies</span><div class="mo-field-val" style="display:flex;flex-direction:column;gap:5px">'+coOpts+'</div></div>'
    +'<div class="mo-field-row"><span class="mo-field-lbl">Colour</span><div class="mo-field-val" style="display:flex;gap:6px;align-items:center">'+colorBtns+'<input type="hidden" id="u-color" value="'+esc(u&&Safe.css(u.color)?u.color:colors[0])+'"></div></div>'
    +'</div>',
    function(){
      if(!_needAdmin()) return;                  // the role may have changed while the dialog was open
      var name=(document.getElementById('u-name')||{}).value||''; if(!name.trim()){toast('Type the user name, then press Save.','warning');return;}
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

  if(!u){ var _ok=document.getElementById('mo-ok'); if(_ok) _ok.textContent='Add user'; }

  setTimeout(function(){document.querySelectorAll('.co-btn').forEach(function(el){el.addEventListener('click',function(){document.getElementById('u-color').value=el.dataset.col;el.parentNode.querySelectorAll('.co-btn').forEach(function(b){b.classList.remove('on');});el.classList.add('on');});});},50);}
function deleteUser(uid) {
  if(!_needAdmin('Only an admin can delete users.')) return;
  if(_serverMode()){ toast('Users are not deleted. Open the user and choose Deactivate instead.','warning'); return; }
  if(uid===((CURRENT_USER||{}).id)){toast('Cannot delete yourself.','warning');return;}
  var t=USERS.find(function(u){return u.id===uid;}); if(!t) return;
  if(t.role==='admin' && USERS.filter(function(x){return x.role==='admin' && x.id!==uid;}).length===0){ toast('This is the last administrator and cannot be deleted.',5000,'warning'); return; }
  askConfirm('Delete user "'+t.name+'"?', {title:'Delete user', okLabel:'Delete user', danger:true}, function(){
    USERS=USERS.filter(function(u){return u.id!==uid;}); _saveUsers(); go('users'); toast('User deleted.');
  });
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
  /* no counter on the button: a red number reads as unread notifications (Q4-16) */
}
function toggleRecentPanel() {
  var dd = document.getElementById('recent-dd');
  if (!dd) return;
  var vis = dd.style.display==='block';
  dd.style.display = vis ? 'none' : 'block';
  if (!vis) {
    dd.innerHTML = '<div class="dropdown-header">Recently viewed</div>'
      + (_recentPages.length ? _recentPages.map(function(r){
          var ago = _timeAgo(r.time);
          return '<button type="button" role="menuitem" data-page="'+esc(r.page)+'" class="dropdown-item" onclick="'+Safe.call('go',r.page)+';toggleRecentPanel()">'
            +'<span class="recent-ico">'+svgIcon(_pageIcon(r.page))+'</span>'
            +'<span class="recent-txt"><span class="recent-nm">'+esc(r.label)+'</span>'
            +'<span class="recent-sub">'+esc(ago)+'</span></span>'
            +'</button>';
        }).join('') : '<div class="recent-empty">No recent pages</div>');
    setTimeout(function(){document.addEventListener('click',function _rdd(){dd.style.display='none';document.removeEventListener('click',_rdd);},{once:true});},10);
  }
}
/* phone: the Recently viewed button is hidden in the bar, so the account menu opens the same list in a dialog */
function showRecentDialog() {
  var h = _recentPages.length ? '<div class="dlg-scroll">' + _recentPages.map(function (r) {
    return '<button type="button" class="dropdown-item" onclick="' + Safe.call('go', r.page) + ';closeMo()"><span class="recent-txt"><span class="recent-nm">' + esc(r.label) + '</span><span class="recent-sub">' + esc(_timeAgo(r.time)) + '</span></span></button>';
  }).join('') + '</div>' : '<div class="recent-empty">No recent pages</div>';
  openMo('Recently viewed', h, null);
}
function _pageIcon(page){
  var icons={dash:'chart',build:'box',quotes:'doc',customers:'customer',purchase:'cart',price:'chart',masters:'box',pricelist:'doc',users:'customer',profile:'customer'};
  return Object.prototype.hasOwnProperty.call(icons,page)?icons[page]:'doc';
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

// ── Global Spotlight Search (EMS openOdooSearch ported) ─
function openOdooSearch() {
  closeCmdPal();
  var _try = document.querySelector('.osearch-hint-try');   // the example uses markup:, which only cost roles can search
  if (_try && _try.style) _try.style.display = _canViewCost() ? '' : 'none';
  var _sIn = document.getElementById('osearchInput');       // the words follow what this role can find; a phone gets a short one
  if (_sIn) {
    var _sFull = 'Search quotes, orders, customers' + (_gsAllowed('products') ? ', products' : '');
    _sIn.placeholder = (window.innerWidth < 600 ? 'Search' : _sFull) + '\u2026'; _sIn.setAttribute('aria-label', _sFull);
  }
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
/* the phone menu drawer: closing it also takes the dimmed overlay away, resets the hamburger and (Esc) puts the keyboard back on it */
function _closeNavDrawer(refocus) {
  var side = document.getElementById('side'); if (!side) return;
  var wasOpen = side.classList.contains('nav-open');
  side.classList.remove('nav-open');
  var ov = document.getElementById('nav-overlay'); if (ov) ov.style.display = 'none';
  var nb = document.getElementById('nav-toggle'); if (nb) { nb.setAttribute('aria-expanded', 'false'); if (wasOpen && refocus && nb.focus && nb.getClientRects().length) nb.focus(); }
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', function () { if (window.innerWidth > 768) _closeNavDrawer(false); });
function _initGlobalKeys() {
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      var _gsOv = document.getElementById('osearchOverlay'), _gsWasOpen = !!(_gsOv && _gsOv.classList.contains('open'));
      closeOdooSearch();
      if (_gsWasOpen) _gsBackToIcon();
      closeCmdPal();
      closeNotes();
      _closeNavDrawer(true);
      if(document.getElementById('mo')&&document.getElementById('mo').classList.contains('on')&&!(typeof askOpen==='function'&&askOpen())&&!(typeof specBack==='function'&&specBack()))moDismiss();
    }
    /* Enter in a plain one-line box of a dialog saves it (same as the Save button). Not in a grid or table, not in a box that handles Enter itself, not when Save is hidden or off. */
    if (e.key === 'Enter' && !e.defaultPrevented && !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      var _mo = document.getElementById('mo'), _t = e.target, _okb = document.getElementById('mo-ok');
      if (_mo && _mo.classList.contains('on') && _t && _t.tagName === 'INPUT' && _mo.contains(_t) && /^(text|number|email|tel|password)$/.test(_t.type || '') &&
          !_t.closest('table') && !_t.hasAttribute('onkeydown') && _okb && !_okb.disabled && _okb.style.display !== 'none' && _moOk) { e.preventDefault(); moOk(); }
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target && e.target.id === 'note-text') { e.preventDefault(); if (typeof addNote === 'function') addNote(); return; }   /* Ctrl+Enter in the note box adds the note */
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


// ── Init: global keyboard shortcuts ─────────
function _emsInit() {
  _initGlobalKeys();
  _initWizardAutosave();
}
/* Every wizard text box that sets a BLD field in its own handler (customer, project, site, quote no., date, title, terms, delivery,
   validity) also schedules the draft autosave. One delegated listener: the inline handlers run first (target phase), this runs after
   them at the document, so no template needs an extra call. The unsaved-changes flag comes from the BLD signature (_bldSig). */
var WIZ_AUTOSAVE_IDS = { 'b-qno':1, 'b-dt':1, 'b-ttl':1, 'b-cust':1, 's1-cust':1, 'b-proj':1, 's3-cust':1, 's3-proj':1, 's3-site':1, 's3-terms':1, 's3-del':1, 's3-val':1 };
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
  // Local-only sample data and the dev administrator live in js/dev-seed.js / js/dev-hooks.js (never deployed).
  brands: [],
  products: [],
  boms: [],
  prices: {},
  quotes: [],
  customers: [],
  purchases: [],
  pricelists: [],
  activity: [],
  counters: { quote: 0 },   // per company, never reset, never reused: the quote sequence
  cats: ['DCDB','ACDB 1Ph','ACDB 3Ph','Combiner','AC Isolator','ACDB+NVR','AC Combiner','SMB']
};


/* ══════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════ */
let _uid = 3000;
function _seedUid() {
  // also looks INSIDE records (payments, BOM entries and items, purchase items): a new id must not repeat one of those
  var m = SalesUtils.maxNumericId([(DB.quotes||[]),(DB.customers||[]),(DB.purchases||[]),(DB.boms||[])]);
  if (m > _uid) _uid = m;
}
const uid = () => ++_uid;
/* Number display. fmt = whole number (counts, dashboards); fmtm = money with 2 decimals (quotes, prints,
   purchase). A real NaN/Infinity is a bug: it is logged, and shown as "NaN" on a developer PC (the optional
   dev hooks exist there only) so it cannot hide as "0". null/undefined/'' (a missing value) still shows 0. */
const _DEV_HOST = (typeof window !== 'undefined') && !!window.__dev;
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
/* a day with the month in words, "09 Dec 2026": the same on every computer, so it cannot be read as day/month or month/day */
function _fmtDateLong(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1] : '';
}
/* date + time of an ISO timestamp, date in the company format (Q4-11) */
function fmtDateTime(ts) {
  var d = new Date(ts); if (isNaN(d.getTime())) return '';
  var p2 = function(n){ return (n < 10 ? '0' : '') + n; };
  return fmtDate(d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())) + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes());      // 24-hour like the Activity log
}
const fmtm = n => { var v = _numOk(n); if (v === null) return _DEV_HOST ? 'NaN' : '0.00'; return v.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2}); };
const fd   = (n, d=1) => (+n||0).toFixed(d);
const esc  = Safe.esc;   // HTML text and quoted attribute values (js/safe.js). Never use it inside onclick="..." strings: Safe.call / Safe.js there.
// Local calendar date (IST 00:00-05:30 must not give yesterday). Logic lives in js/sales-utils.js.
const today = () => SalesUtils.todayLocal();

/* ── Sales helpers (ids, roles, status badges, icons, one place that reads a quote's payable total) ── */
function _eqId(a, b) { return a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b); }
function _byId(list, id) { return (list || []).find(function(x){ return _eqId(x.id, id); }); }
// ids go into inline handlers through data-id (safe for any id text):  <button data-id="..." onclick="fn(this.dataset.id)">
// cost / sell basis for markup maths (ex-GST). Uses the saved totals when present, else cost and sell.
/* the Margin column of the Quotes list: the real markup of the saved quote (same basis as the Dashboard), else the typed default */
function _qListMargin(q) {
  var rm = SalesUtils.weightedMarkup([quoteMarkupBasis(q)]);
  if (rm !== null && isFinite(rm)) return (Math.round(rm * 100) / 100) + '%';
  return q.margin === undefined || q.margin === null ? '—' : q.margin + '%';
}
function quoteMarkupBasis(q) {
  var t = q && q.totals;
  /* CEO decision (Fix-A follow-up): average markup = (subtotal - discount - cost) / cost. Freight, other charges and GST are NOT part of it
     (taxable includes freight and other charges, so it is not used). Old records: q.sell = subtotal + freight + other. */
  if (t && isFinite(+t.cost) && isFinite(+t.subtotal)) return { cost: +t.cost, sell: +t.subtotal - (+t.discount || 0) };
  return { cost: +(q && q.cost), sell: +(q && q.sell) - (+(q && q.freight) || 0) - (+(q && q.other) || 0) - (+(q && q.discAmt) || 0) };
}
/* Quotes: admin / manager edit any quote that is not void; role "user" only its own DRAFTS (createdBy). Old quotes without an owner: admin / manager only. */
function _canEditQuote(q) { return SalesUtils.canEditQuote(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q); }
function _canDeleteDraft(q) {
  return SalesUtils.canDeleteDraft(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q,
    (DB.purchases || []).some(function(p){ return _eqId(p.qid, q.id); }));
}
function _canViewCost() { return typeof _userCan === 'function' && _userCan('view_cost'); }
// admin + manager: change status, void, product orders. Role "user": view and create/save quotes only.
function _canSalesAdmin() { return typeof _userCan === 'function' && _userCan('sales_admin'); }
function _needSalesAdmin() {
  if (_canSalesAdmin()) return true;
  toast('Your role can view and create quotes only, so nothing was changed. Ask an administrator if you need this.', 'warning');
  return false;
}
// Role matrix lives in js/sales-utils.js (tested). Role "user" has no Purchase; managers have no admin pages.
// Price Matrix, Masters (brands, products, BOM templates) and Product Manager show cost: admin + manager only (CEO decision 1, 2026-10-14)
var MASTERS_PAGES = { price: 1, masters: 1, pricelist: 1 };
/* The per-box code(s) a page needs (any one of the list). Pages not listed need none. */
var PAGE_BOXES = { dash: ['dash.view'], quotes: ['quote.view'], customers: ['customer.view'], purchase: ['po.view'], masters: ['master.edit'], boms: ['bom.edit'], kits: ['kit.edit'],
  pricelist: ['price.edit', 'pricelist.edit'], price: ['cost.view'], activity: ['activity.view'], profile: ['company.profile'], companies: ['company.manage'],
  settings: ['company.profile', 'data.transfer'] };
function _pageBox(pg) {
  var need = PAGE_BOXES.hasOwnProperty(pg) ? PAGE_BOXES[pg] : null;
  if (!need) return true;
  return need.some(function (c) { return _userCan(c); });
}
function _pageAllowed(pg) {
  if (CURRENT_USER && CURRENT_USER.server===true && Array.isArray(CURRENT_USER.permissions)) {     // server mode: pages follow the server's permission list
    if (!_pageBox(pg)) return false;                              // per-box access: the page's own box must be ticked (no box list from the server = no restriction)
    if (SalesUtils.ADMIN_PAGES.hasOwnProperty(pg)) return _userCan('manage_users');
    if (SalesUtils.STAFF_PAGES.hasOwnProperty(pg)) return _userCan('sales_admin');
    if (MASTERS_PAGES.hasOwnProperty(pg)) return _userCan('edit_masters');
    if (pg === 'profile') return _userCan('edit_profile');       // Company Profile: the server grants edit_profile to admins only (a user and a manager never see it)
    return true;
  }
  if (!SalesUtils.roleCanOpenPage(CURRENT_USER ? CURRENT_USER.role : 'user', pg)) return false;
  if (MASTERS_PAGES.hasOwnProperty(pg)) return _userCan('edit_masters');
  return true;
}
function _needPage(pg) {
  if (_pageAllowed(pg)) return true;
  toast('Your role cannot open this page. Ask an administrator if you need it.', 'warning');
  return false;
}
// money with paise: 12,34,567.50
const fmt2 = n => SalesUtils.fmtMoney2(n);

// Inline SVG icon, same look as the existing Edit / Delete buttons (stroke 1.6, 16px, currentColor)
var _SVG_PATHS = {
  edit:     '<path d="M14.5 2.5l3 3L6 17H3v-3z"/>',
  print:    '<rect x="4" y="7" width="12" height="8" rx="1"/><path d="M14 7V4H6v3M6 11h8M6 14h4"/>',
  share:    '<circle cx="4.5" cy="10" r="2.2"/><circle cx="15.5" cy="4.5" r="2.2"/><circle cx="15.5" cy="15.5" r="2.2"/><path d="M6.4 9l7.2-3.6M6.4 11l7.2 3.6"/>',
  eye:      '<path d="M1.5 10s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z"/><circle cx="10" cy="10" r="2.5"/>',
  clone:    '<rect x="7" y="7" width="10" height="11" rx="1"/><path d="M3 13V3h10"/>',
  note:     '<path d="M3 3h14v10l-4 4H3z"/><path d="M7 8h6M7 11h4"/>',
  cart:     '<path d="M1.5 2h2l2.3 8.5h8.7l2-6H5.2"/><circle cx="8" cy="15.5" r="1.4"/><circle cx="14.5" cy="15.5" r="1.4"/>',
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
  box:      '<path d="M10 2l8 4v8l-8 4-8-4V6z"/><path d="M10 2v16M2 6l8 4 8-4"/>',
  tag:      '<path d="M3 3h6l8 8-6 6-8-8z"/><circle cx="6.5" cy="6.5" r="1"/>',
  rupee:    '<path d="M6 4h8M6 8h8M6 8c5 0 6 4 0 4l6 5"/>',
  chat:     '<path d="M3 4h14v10H8l-4 3v-3H3z"/>',
  mail:     '<rect x="2" y="4" width="16" height="12" rx="1"/><path d="M2 5l8 6 8-6"/>',
  gear:     '<path d="M8.6 2.4h2.8l.4 2.1 1.4.8 2-.7 1.4 2.4-1.6 1.4v1.7l1.6 1.4-1.4 2.4-2-.7-1.4.8-.4 2.1H8.6l-.4-2.1-1.4-.8-2 .7-1.4-2.4 1.6-1.4V8.4L3.4 7l1.4-2.4 2 .7 1.4-.8z"/><circle cx="10" cy="9.25" r="2.3"/>',
  bolt:     '<path d="M11 2L4 11h6l-1 7 7-9h-6z"/>',
  chevron:'<path d="M7.5 4.5l5.5 5.5-5.5 5.5"/>',
  arrowl:   '<path d="M16 10H4M9 5l-5 5 5 5"/>',
  clock:    '<circle cx="10" cy="10" r="7.5"/><path d="M10 6v4l2.5 2.5"/>',
  help:     '<circle cx="10" cy="10" r="7.5"/><path d="M7.7 7.7a2.4 2.4 0 014.6 1c0 1.6-2.3 1.9-2.3 3.3M10 14.8v.4"/>',
  plus:     '<path d="M10 3v14M3 10h14"/>',
  download: '<path d="M10 3v10M6 9l4 4 4-4M3 17h14"/>',
  down:     '<path d="M10 4v12M5 11l5 5 5-5"/>',
  upload:   '<path d="M10 13V3M6 7l4-4 4 4M3 17h14"/>',
  activity: '<path d="M1 10h3l2-7 3 14 3-10 2 3h5"/>',
  save:     '<path d="M4 2h9l3 3v13H4z"/><rect x="7" y="13" width="6" height="5"/><path d="M7 2v5h6V2"/>',
  template: '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="M3 8h14M8 8v9"/>',
  list:     '<path d="M4 5h12M4 10h12M4 15h7"/>',
  product:  '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="M10 7v6M7 10h6"/>',
  refresh:  '<path d="M3 10a7 7 0 0112-4.9L17 7M17 10a7 7 0 01-12 4.9L3 13M17 3v4h-4M3 17v-4h4"/>',
  more:     '<circle cx="4.5" cy="10" r="1.2"/><circle cx="10" cy="10" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/>',
  lock:     '<rect x="4" y="9" width="12" height="8.5" rx="1.5"/><path d="M7 9V6.5a3 3 0 016 0V9"/>',
  book:     '<path d="M3 4.5A1.5 1.5 0 014.5 3H10v14H4.5A1.5 1.5 0 013 15.5zM17 4.5A1.5 1.5 0 0015.5 3H10v14h5.5a1.5 1.5 0 001.5-1.5z"/>',
  keyboard: '<rect x="2" y="5" width="16" height="10" rx="1.5"/><path d="M5 8.5h.5M8 8.5h.5M11 8.5h.5M14 8.5h.5M6 12h8"/>',
  info:     '<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5M10 6.2v.4"/>',
  moon:     '<path d="M16.5 12.5A7 7 0 017.5 3.5a7 7 0 109 9z"/>',
  home:     '<path d="M3 9l7-6 7 6v8H3z"/><path d="M8 17v-5h4v5"/>',
  table:    '<rect x="3" y="4" width="14" height="12" rx="1"/><path d="M3 8h14M3 12h14M8 4v12"/>',
  filter:   '<path d="M3 4.5h14l-5.5 6.5v5l-3-1.5V11z"/>',
  layers:   '<path d="M10 3l7.5 4L10 11 2.5 7z"/><path d="M2.5 10.5L10 14.5l7.5-4M2.5 13.5l7.5 4 7.5-4"/>',
  star:     '<path d="M10 2.6l2.3 4.7 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L2.5 8l5.2-.7z"/>',
  x:        '<path d="M5 5l10 10M15 5L5 15"/>',
  cartplus: '<path d="M1.5 3h2l2.2 8.5h8.7l1.4-4.2"/><path d="M14.5 1.5v6M11.5 4.5h6"/><circle cx="8" cy="15.5" r="1.4"/><circle cx="14" cy="15.5" r="1.4"/>',
  docplus:  '<path d="M4 2h7l4 4v12H4z"/><path d="M11 2v4h4M9.5 9v6M6.5 12h6"/>',
  version:  '<path d="M4 2h7l4 4v12H4z"/><path d="M11 2v4h4M9.5 15V9.5M7 12l2.5-2.5L12 12"/>',
  file:     '<path d="M5 2h7l4 4v12H5z"/><path d="M12 2v4h4"/>'
};
function svgIcon(name, size) {
  var s = Safe.num(size, 16);
  var path = Object.prototype.hasOwnProperty.call(_SVG_PATHS, name) ? _SVG_PATHS[name] : '';   // constant markup from the table above
  return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+Safe.raw(path)+'</svg>';
}
// icon button with title + aria-label; the handler gets the record id through data-id.
// fn is the NAME of a function written in our own code (never data); anything else is refused.
function iconBtn(name, label, fn, id, cls, txt) {
  if (!/^[A-Za-z_$][\w$]*$/.test(String(fn))) fn = 'void';
  // REVIEW-accepted: fn is a function NAME written in our own code and checked above; the record id travels in data-id
  return '<button type="button" class="btn btn-secondary btn-sm'+(cls?' '+esc(cls):'')+'" data-id="'+esc(id)+'" onclick="'+Safe.raw(fn)+'(this.dataset.id)" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+svgIcon(name)+(txt?'<span class="ib-txt">'+esc(txt)+'</span>':'')+'</button>';
}

/* An inner action shown as an icon (36 px): the same words as hover name and label. code is a handler written in our own code, never data;
   the record id travels in data-id. txt = a count shown beside the icon. */
function actIcon(icon, label, code, id, cls, txt) {
  return '<button type="button" class="btn btn-secondary icn-btn'+(cls?' '+esc(cls):'')+'" data-id="'+esc(id)+'" onclick="'+Safe.raw(code)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+svgIcon(icon)+(txt===undefined||txt===''?'':'<span class="ib-txt">'+esc(txt)+'</span>')+'</button>';
}

/* Row actions, two renderings of the same list (Q4-4): icon buttons for wide screens, a text menu (details) on phones.
   list = [{i:icon, l:label, f:function NAME written in our code, c:optional css class}]; the record id travels in data-id.
   CSS shows one of the two; both are real buttons with their own labels. */
function rowActions(id, list, label) {
  var ok = list.filter(function(a){ return /^[A-Za-z_$][\w$]*$/.test(String(a.f)); });
  if (!ok.length) return '';
  // REVIEW-accepted: a.f is a function NAME written in our own code and checked above; the id travels in data-id. The click does not reach the row.
  var icons = ok.map(function(a){
    return '<button type="button" class="btn btn-secondary btn-sm'+(a.c?' '+esc(a.c):'')+'" data-id="'+esc(id)+'" onclick="event.stopPropagation();'+Safe.raw(a.f)+'(this.dataset.id)" title="'+esc(a.l)+'" aria-label="'+esc(a.l)+'">'+svgIcon(a.i)+(a.t?esc(a.t):'')+'</button>';
  }).join('');
  var items = ok.map(function(a){
    return '<button type="button" class="menu-item'+(a.c&&a.c.indexOf('text-danger')>=0?' danger':'')+'" data-id="'+esc(id)+'" onclick="event.stopPropagation();'+Safe.raw(a.f)+'(this.dataset.id)">'+svgIcon(a.i)+'<span>'+esc(a.l)+'</span></button>';
  }).join('');
  return '<div class="row-acts">'+icons+'</div>'+
    '<details class="row-menu" onclick="event.stopPropagation()"><summary class="row-more" aria-label="'+esc(label||'Actions')+'" title="'+esc(label||'Actions')+'">'+svgIcon('more')+'</summary><div class="row-menu-pop">'+items+'</div></details>';
}

// One status helper for every badge (soft look: tint + dark text, existing classes only)
var QUOTE_ST_CLASS = {draft:'st-draft', sent:'st-sent', won:'st-won', lost:'st-lost', void:'badge-secondary'};
var QUOTE_BADGE_CLASS = {draft:'badge-secondary', sent:'badge-info', won:'badge-success', lost:'badge-danger', void:'badge-secondary'};
function stLabel(s) { s = String(s||''); return s.charAt(0).toUpperCase() + s.slice(1); }
function stBadge(kind, status) {
  var map = QUOTE_BADGE_CLASS;
  var st = SalesUtils.normStatus(status);
  return '<span class="badge '+Safe.attr(Object.prototype.hasOwnProperty.call(map,st)?map[st]:'badge-secondary')+'">'+esc(stLabel(st))+'</span>';
}
// live (not void) records
function _liveQuotes() { return (DB.quotes||[]).filter(function(q){ return q.status !== 'void'; }); }
function _updateCounts() {
  var qn = _liveQuotes().length, pn = (DB.purchases||[]).filter(function(p){return !p.void;}).length;
  var qc = document.getElementById('qcnt');       if (qc) { qc.textContent = qn; qc.style.display = qn ? '' : 'none'; }       // a badge with 0 says nothing
  var pc = document.getElementById('pcnt');       if (pc) { pc.textContent = pn; pc.style.display = pn ? '' : 'none'; }
}

const gP   = (bid, pid) => { if(!bid||!pid) return 0; var v=DB.prices[bid+'_'+pid]; if(v===undefined && typeof SrvSales!=='undefined' && SrvSales.on() && !_canViewCost()){ var sr=SrvSales.sellRate(bid,pid); return sr!==undefined?sr:0; } return (v!==undefined&&!isNaN(+v))?+v:0; };
const gB   = id => DB.brands.find(b => b.id === id);
const gPr  = id => DB.products.find(p => p.id === id);
const gBom = id => DB.boms.find(b => b.id === id);
const aB   = () => DB.brands.filter(b => b.on);

/* Cost rate of a BOM item inside a quote / the editor.
   Order: cr (user override, kept) -> rate (price frozen when the row was added / the quote was saved,
   0 is a valid frozen value) -> today's price matrix (only for rows that never had a rate).
   A row only has `cr` when a rate was typed by hand, or when it came from a template item with a FIXED rate (see tmplRate). */
function effRate(item) {
  if (!item) return 0;
  if (item.cr !== null && item.cr !== undefined && item.cr !== '' && !isNaN(+item.cr)) return Math.max(0, +item.cr);
  if (item.rate !== null && item.rate !== undefined && item.rate !== '' && !isNaN(+item.rate)) return Math.max(0, +item.rate);
  return gP(item.bid, item.pid);
}
/* Cost rate of a BOM TEMPLATE item (DB.boms[].items[]) - the same rule everywhere (preview = card = quote = builder):
     1. fixedRate:true and rate > 0   -> that rate (a price somebody typed on purpose: it ignores the matrix)
     2. the price matrix (brand + product)
     3. no matrix price yet: the older stored `rate` of the item, if any (legacy fallback), else 0
   `rate` WITHOUT fixedRate is never an override: it only fills in when the matrix has no price. */
function tmplRate(i) {
  if (!i) return 0;
  var r = (i.rate !== null && i.rate !== undefined && i.rate !== '' && !isNaN(+i.rate) && +i.rate > 0) ? +i.rate : 0;
  if (r && i.fixedRate === true) return r;
  var m = gP(i.bid, i.pid);
  return m > 0 ? m : r;
}
/* where the price of a template item comes from: 'fixed' | 'matrix' | 'template' (older stored rate, matrix has no price) | 'none' */
function tmplSource(i) {
  if (!i) return 'none';
  var r = (i.rate !== null && i.rate !== undefined && i.rate !== '' && !isNaN(+i.rate) && +i.rate > 0) ? +i.rate : 0;
  if (r && i.fixedRate === true) return 'fixed';
  if (gP(i.bid, i.pid) > 0) return 'matrix';
  return r ? 'template' : 'none';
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
function coMarkupDefault() { if (typeof SrvSales!=='undefined' && SrvSales.on() && !_canViewCost()) return 0; return Math.max(0, numOr(CO.marginDefault, 20)); }

/* Activity log entry: ISO time + user name; the newest 1000 are kept (QA 2, Q2-M6). */
function log(msg) {
  if (_serverMode()) return;                    // server mode: the database writes the audit trail (the Activity log reads it)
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
    'DCDB':'o_tag_color_4', 'ACDB':'o_tag_color_10', 'ACDB+NVR':'o_tag_color_5',
    'COMBINER':'o_tag_color_7', 'SMB':'o_tag_color_7', 'JB':'o_tag_color_5',
    'HYBRID':'o_tag_color_5', 'SOLAR':'o_tag_color_5', 'DC':'o_tag_color_4', 'AC':'o_tag_color_10'
  };
  const key = Object.keys(m).find(k => c && c.toUpperCase().includes(k.toUpperCase()));
  return '<span class="o_tag '+Safe.attr(key?m[key]:'o_tag_color_5')+'">'+esc(c)+'</span>';
}

/* ══════════════════════════════════════════════════════
   BUILDER STATE
══════════════════════════════════════════════════════ */
let BLD = {};

function openTmplPicker(){
  function _mk(fl){
    var cats=[];fl.forEach(function(b){if(cats.indexOf(b.cat)<0)cats.push(b.cat);});
    if(!fl.length)return '<div class="tx-m p3">No BOMs match.</div>';
    return cats.map(function(cat){
      var cb=fl.filter(function(b){return b.cat===cat;});
      return '<div class="mb4">'+
        '<div class="tp-cat">'+esc(cat)+' ('+cb.length+')</div>'+
        '<div class="tp-grid">'+
        cb.map(function(t){
          var cost=tmplCost(t);
          var mp=_ratesHidden()?0:t.items.filter(function(i){return !tmplRate(i);}).length;
          return '<button type="button" class="tp-card" onclick="'+Safe.call('_tpPick',t.id)+'">'+
            '<span class="tp-card-cat">'+esc(t.cat)+'</span>'+
            '<span class="tp-card-name">'+esc(t.n)+'</span>'+
            '<span class="tp-card-spec">'+esc(t.specs||'')+'</span>'+
            '<span class="tp-card-cost">'+(_userCan('view_cost')?'₹'+fmt(cost):'')+(mp?' <span class="text-danger tx-xs">('+mp+' unpriced)</span>':'')+'</span>'+
          '</button>';
        }).join('')+'</div></div>';
    }).join('');
  }
  window._tpPick=function(tid){
    var t=gBom(tid);if(!t)return;
    closeMo();
    newQuote(false, function(){
      var e=newBomEntry(t.n);
      e.tmplId=tid;
      e.specs=t.specs||'';
      e.items=t.items.map(itemFromTmpl);
      BLD.boms.push(e); if(typeof bomMarkSeen==='function') bomMarkSeen(e);
      BLD.activeBom=BLD.boms.length-1;
      BLD.step=1;
      go('build');
      toast('Started with “'+t.n+'”');
    });
  };
  window._tpRender=function(q){
    var fl=(q?DB.boms.filter(function(b){return (b.n+' '+b.cat+' '+(b.specs||'')).toLowerCase().indexOf(q.toLowerCase())>=0;}):DB.boms).filter(function(b){return b._active!==false;});   // a hidden template (bulk Hide) is not offered
    return _mk(fl);
  };
  openMo('Select BOM — New quote',
    '<div class="mb3">'+
      '<input id="tp-q" type="search" placeholder="Search BOMs..." aria-label="Search templates" '+
        'oninput="document.getElementById(\'tp-bd\').innerHTML=_tpRender(this.value)" autocomplete="off">'+
    '</div>'+
    '<div id="tp-bd" class="tp-scroll">'+_mk(DB.boms.filter(function(b){return b._active!==false;}))+'</div>',
  null);
  setTimeout(function(){
    setMoSize('lg');var el=document.getElementById('tp-q');if(el)el.focus();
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
let PAGE = 'dash', mTab = 'brands', pmFilter = '', pmBrand = '', qFilter = 'all', qSearch = '', bomSearch = '', tmplSearch = '', qSortCol = 'savedAt', qSortDir = -1, qPage = 0, qDue = '';
var _qSrchT = null;
// list state for Quotes / Purchase (declared here so strict mode never sees an undeclared name)
var purFromQuote = '';      /* the quote number a product order list was opened for (viewQuotePurchase): a one-line note says why the list is narrowed */
var purKeep = null;      /* orders that stay in the list after a received quantity moved them out of the chosen stage: { f: stage, s: search, ids } (R2-A4-26) */
var qShowVoid = false, purSearch = '', purFilter = 'all', purSort = 'date', purSortDir = -1, purShowVoid = false;

const META = {
  dash:     ['Dashboard', 'Overview · Pipeline · Quick actions'],
  build:    ['New Quote', 'Step-by-step BOM builder'],
  quotes:   ['Quotes', 'Manage quotations · Track status'],
  purchase: ['Product Orders', 'Component procurement lists'],
  price:    ['Product Manager', 'Brand × Product pricing — edit inline'],
  masters:  ['Master Table', 'Brands · Products · Categories · Units'],
  customers:['Customers', 'Customer database · Quote history'],
  settings: ['Settings', 'Theme · Preferences · Data'],
  profile:  ['Company Profile', 'Logo · Address · GSTIN · Bank details'],
  pricelist:['Product Manager', 'All products with standard prices · Download · Print'],
  users:    ['Users', 'Access rights · PIN · Companies'],
  companies:['Companies', 'Multi-company management'],
};

// Pages only an admin may open (menu entries are hidden for other roles in _applyRoleMenus)
var ADMIN_PAGES = { users: 1, companies: 1, settings: 1 };

/* ── One title line for every list page (UI rules 21-29): name, New, Quick actions, Search, Filter, Stage, warnings, view buttons ──
   A page draws its tools in <div class="lh-tools">; _lhMount moves them into the title line. The code strings are literals written in this app, never data. */
var _lhOpen = '';
function lhTools(inner) { return '<div class="lh-tools">' + inner + '</div>'; }
function lhDrop(key, label, body, cls, name, icon) {
  var on = _lhOpen === key;
  return '<div class="lh-dd ' + Safe.attr(cls || '') + (on ? ' open' : '') + '" data-lh="' + Safe.attr(key) + '">' +
    '<button type="button" class="btn btn-secondary lh-btn" aria-haspopup="true" aria-expanded="' + (on ? 'true' : 'false') + '" aria-label="' + Safe.attr(name || label) + '" data-lh-toggle="' + Safe.attr(key) + '">' + (icon && typeof svgIcon === 'function' ? svgIcon(icon, 14) + ' ' : '') + Safe.esc(label) + '</button>' +
    '<div class="lh-pop" role="group" aria-label="' + Safe.attr(name || label) + '">' + body + '</div></div>';
}
/* a filter can hold several values at once, kept as one string 'a|b' (an empty one is '' or 'all') */
function _fl(v) { return v && v !== 'all' ? String(v).split('|') : []; }
function _fhas(sel, v) { var k = String(v == null ? '' : v).toLowerCase(); return _fl(sel).some(function (x) { return x.toLowerCase() === k; }); }
function _ftog(sel, v, empty) { var k = String(v).toLowerCase(), l = _fl(sel), n = l.filter(function (x) { return x.toLowerCase() !== k; }); if (n.length === l.length) n.push(String(v)); return n.join('|') || empty; }
function lhFilterLabel(n) { return 'Filter' + (n ? ' (' + n + ')' : ''); }   // the small arrow is drawn by CSS
function lhFilter(n, body, clearCode) {
  return lhDrop('filter', lhFilterLabel(n), body + '<button type="button" class="lh-link lh-clear" data-lh-close onclick="' + clearCode + '">Clear filters</button>', 'lh-flt' + (n ? ' on' : ''), n ? 'Filter, ' + n + ' applied' : 'Filter');
}
/* things to put right, real counts only: [{label, n, code, on}] */
function lhWarn(items) {
  var list = items.filter(function (i) { return i.n > 0 || i.on; });
  if (!list.length) return '';
  var total = list.reduce(function (s, i) { return s + i.n; }, 0);
  return '<div class="lh-warnlist" role="group" aria-label="Things to fix: ' + Safe.num(total, 0) + '" data-warn-n="' + Safe.num(total, 0) + '"><div class="tb-exp-head">Needs fixing</div>' + list.map(function (i) {
    return '<button type="button" class="lh-row' + (i.on ? ' on' : '') + '" aria-pressed="' + (i.on ? 'true' : 'false') + '" data-lh-close onclick="' + i.code + '"><span class="lh-rl"><span class="lh-rk">' + (i.on ? svgIcon('check', 16) : '') + '</span>' + Safe.esc(i.label) + '</span><span class="lh-rc">' + Safe.num(i.n, 0) + '</span></button>';
  }).join('') + '</div>';
}
function _lhFilterState(n) {
  var d = document.querySelector('#tbar-flt .lh-flt'), b = d && d.querySelector('.lh-btn');
  if (!b) return;
  b.textContent = lhFilterLabel(n);
  b.setAttribute('aria-label', n ? 'Filter, ' + n + ' applied' : 'Filter');
  if (d.classList) d.classList.toggle('on', !!n);
  setTimeout(function () { _lhChrome(d); }, 0);   // after the page has redrawn its warning section
}
function _lhMount() {
  try {
    var slot = document.getElementById('tbar-flt');
    if (!slot) return;
    slot.innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('#cnt .lh-tools') || [], function (src) {
      if (!slot.appendChild) return;
      while (src.firstChild) slot.appendChild(src.firstChild);
      if (src.remove) src.remove();
    });
    _lhCompose(slot);
  } catch (e) { /* the tools stay where the page drew them */ }
}
/* Odoo-like search view: the search box, its chips, the warning count and ONE panel (filters, warnings, Group By, Favorites) are one control */
function _lhNode(html) { var t = document.createElement('div'); t.innerHTML = Safe.raw(html); return t.firstChild; }
function _lhCompose(slot) {
  if (!slot.querySelector) return;
  var inp = slot.querySelector('input.lh-search'); if (!inp) return;
  var f = slot.querySelector('.lh-flt');
  if (!f) { f = _lhNode(lhFilter(0, '', '')); f.querySelector('.lh-clear').remove(); slot.insertBefore(f, slot.firstChild); }
  var pop = f.querySelector('.lh-pop'), btn = f.querySelector('.lh-btn'), col = _lhNode('<div class="lh-col"><div class="tb-exp-head lh-ch">' + svgIcon('filter', 16) + '<span>Filters</span></div></div>');
  while (pop.firstChild) col.appendChild(pop.firstChild);
  pop.appendChild(col);
  var clear = col.querySelector('.lh-clear');
  Array.prototype.forEach.call(slot.querySelectorAll('select.lh-stage, select[data-multi]'), function (s) {
    var from = s.closest ? s.closest('label.lh-f') : null;
    if (!s.options || !s.options.length || typeof document.createElement !== 'function') { var l = _lhNode('<label class="lh-f">Status</label>'); l.appendChild(s); col.insertBefore(l, col.children[1] || null); return; }
    var sl = Safe.esc(s.getAttribute('aria-label') || 'Status');      // the heading is the select's own word (Status)
    var box = _lhNode('<div class="lh-opts" role="group" aria-label="' + sl + '"><div class="lh-gl">' + sl + '</div></div>'), all = s.options[0].value;
    Array.prototype.forEach.call(s.options, function (o, i) {
      if (!i) return;   // the first option is "all"; pressing the active row again goes back to it
      var multi = s.hasAttribute('data-multi');
      var m = /^(?:(?:Stage|Status):\s*)?(.*?)\s*\((\d+)\)\s*$/.exec(o.text) || [0, o.text, ''], on = multi ? _fhas(s.getAttribute('data-sel'), o.value) : s.value === o.value;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lh-row lh-opt' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('data-v', o.value);
      var t = document.createElement('span'); t.className = 'lh-rl'; var k = document.createElement('span'); k.className = 'lh-rk'; if (on) k.innerHTML = Safe.raw(svgIcon('check', 16)); t.appendChild(k); var d = document.createElement('i'); d.className = 'lh-dot'; t.appendChild(d); t.appendChild(document.createTextNode(m[1])); b.appendChild(t);
      var c = document.createElement('span'); c.className = 'lh-rc'; c.textContent = m[2]; b.appendChild(c);
      b.onclick = function () {
        if (!multi) { s.value = s.value === o.value ? all : o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return; }
        var next = _ftog(s.getAttribute('data-sel'), o.value, all), now = _fhas(next, o.value), opt = document.createElement('option');
        s.setAttribute('data-sel', next); b.classList.toggle('on', now); b.setAttribute('aria-pressed', now ? 'true' : 'false'); k.innerHTML = Safe.raw(now ? svgIcon('check', 16) : '');
        opt.value = next; s.appendChild(opt); s.value = next; s.dispatchEvent(new Event('change', { bubbles: true }));
      };
      box.appendChild(b);
    });
    s.hidden = true; box.appendChild(s); col.insertBefore(box, col.children[1] || null); if (from && from.remove) from.remove();
  });
  Array.prototype.forEach.call(col.querySelectorAll('label.lh-f'), function (l) {   // "Category: all", "Brand: all" inside the box instead of a label above it
    var sel = l.querySelector('select'), t = l.firstChild; if (!sel || !sel.options || !t || t.nodeType !== 3) return;
    var name = String(t.nodeValue || '').trim(); if (!name) return;
    Array.prototype.forEach.call(sel.options, function (o, i) { var v = o.value; o.text = name + ': ' + (i === 0 && /^all\b/i.test(o.text) ? 'all' : o.text); o.value = v; });
    var sp = document.createElement('span'); sp.className = 'lh-fl'; sp.textContent = name; l.replaceChild(sp, t);
  });
  Array.prototype.forEach.call(slot.querySelectorAll('.lh-warnlist, #pl-warn, #pmx-warn, #prm-warn'), function (w) {
    if (!f.contains(w)) col.insertBefore(w, clear);   // a wrapper moves with its list, so the page can still refresh it
  });
  if (col.children.length === 1) col.insertBefore(_lhNode('<div class="lh-empty">No filters on this list.</div>'), clear);
  var extra = _lhPanelExtra(); if (extra) { pop.insertAdjacentHTML('beforeend', Safe.raw(extra)); if (clear && clear.remove) clear.remove(); }   // one "Clear filters" in the panel (it also clears the search words and the group)
  f.insertBefore(_lhNode('<span class="lh-chips"></span>'), btn);
  f.insertBefore(inp, btn);
  f.insertBefore(_lhNode('<button type="button" class="lh-warnbadge" aria-haspopup="true" aria-expanded="false" data-lh-toggle="filter"></button>'), btn);
  _lhChrome(f);
}
/* chips and the warning count follow the current state */
function _lhChrome(f) {
  if (!f || !f.querySelector) return;
  var c = f.querySelector('.lh-chips'); if (c) c.innerHTML = Safe.raw(_lhChipsHtml());
  var b = f.querySelector('.lh-warnbadge'); if (!b) return;
  var list = f.querySelector('.lh-warnlist'), n = list ? +list.getAttribute('data-warn-n') || 0 : 0;
  b.hidden = !list;
  b.innerHTML = Safe.raw(svgIcon('alert', 14) + ' ' + Safe.num(n, 0) + (n === 1 ? ' needs fixing' : ' need fixing'));
  b.setAttribute('aria-label', 'Things to fix: ' + n);
  b.title = 'Things to fix: ' + n;
  /* only one thing to fix (Customers: No phone number): the pill applies that filter directly (a second press takes it off); several: it opens the panel */
  var rows = list ? list.querySelectorAll('.lh-row') : [], one = rows.length === 1 ? rows[0] : null;
  if (one) {
    var what = String((one.querySelector('.lh-rl') || {}).textContent || '').trim(), on = one.getAttribute('aria-pressed') === 'true';
    b.removeAttribute('data-lh-toggle'); b.removeAttribute('aria-haspopup'); b.removeAttribute('aria-expanded');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', 'Things to fix: ' + n + '. ' + (on ? 'Press to show everyone again.' : 'Press to show only: ' + what + '.'));
    b.title = on ? 'Showing only: ' + what + '. Press to show everyone again.' : 'Press to show only: ' + what;
    b.onclick = function (e) { if (e && e.stopPropagation) e.stopPropagation(); one.click(); };
  } else {
    b.setAttribute('data-lh-toggle', 'filter'); b.setAttribute('aria-haspopup', 'true'); b.removeAttribute('aria-pressed'); b.onclick = null;
  }
}

/* what each list remembers: [read, write, empty value, chip text (none for the search words)] */
function _lhView() { if (PAGE === 'pricelist' && typeof _plPrmOn === 'function' && _plPrmOn()) return 'masters:price'; return PAGE === 'masters' ? 'masters:' + mTab : PAGE; }
function _lhFields(view) {
  var yes = function (t) { return function () { return t; }; }, say = function (p) { return function (v) { return p + ': ' + v; }; };
  var brand = function (v) { var b = gB(v); return 'Brand: ' + (b ? b.n : v); };
  switch (view) {
    case 'quotes': return [[function () { return qSearch; }, function (v) { qSearch = v; }, ''],
      [function () { return qFilter; }, function (v) { qFilter = v; }, 'all', function (v) { return 'Status: ' + stLabel(v); }],
      [function () { return qDue; }, function (v) { qDue = v; }, '', function (v) { return v === 'expired' ? 'Expired' : 'Expiring soon'; }],
      [function () { return qShowVoid; }, function (v) { qShowVoid = v; }, false, yes('Show void')]];
    case 'purchase': return [[function () { return purSearch; }, function (v) { purSearch = v; }, ''],
      [function () { return purFilter; }, function (v) { purFilter = v; }, 'all', function (v) { return 'Status: ' + String(v).charAt(0).toUpperCase() + String(v).slice(1); }],
      [function () { return purShowVoid; }, function (v) { purShowVoid = v; }, false, yes('Show void')]];
    case 'price': return [[function () { return pmFilter; }, function (v) { pmFilter = v; }, ''],
      [function () { return pmBrand; }, function (v) { pmBrand = v; }, '', brand],
      [function () { return pmCat === null ? '*' : pmCat; }, function (v) { pmCat = v; }, '*', say('Category')],
      [function () { return pmOnlyMissing; }, function (v) { pmOnlyMissing = v; }, false, yes('Used but no price')]];
    case 'pricelist': return [[function () { return _plFilter; }, function (v) { _plFilter = v; }, ''],
      [function () { return _plCat; }, function (v) { _plCat = v; }, '', say('Category')],
      [function () { return _plBrand; }, function (v) { _plBrand = v; }, '', brand],
      [function () { return _plPriceMin; }, function (v) { _plPriceMin = v; }, '', say('Min ₹')],
      [function () { return _plPriceMax; }, function (v) { _plPriceMax = v; }, '', say('Max ₹')],
      [function () { return _plWarn; }, function (v) { _plWarn = v; }, '', function (v) { return v === 'stale' ? 'Not updated today' : v === 'priced' ? 'Priced' : 'No price'; }, function (v) { return v === 'priced' || v === 'unpriced'; }]];   /* 5th: a pressed quick filter shows it, no chip */
    case 'customers': return [[function () { return custSearch; }, function (v) { custSearch = v; }, ''],
      [function () { return custTypeFilter; }, function (v) { custTypeFilter = v; }, '', function (v) { return v === '_nophone' ? 'No phone number' : v === '_docs' ? 'With documents' : v === '_pl' ? 'With pricelist' : 'Type: ' + v; }, function (v) { return v === 'Installer' || v === '_docs' || v === '_pl'; }],
      [function () { return custShowArchived; }, function (v) { custShowArchived = v; }, false, yes('Archived')]];
    case 'masters:brands': return [[function () { return brandSearch; }, function (v) { brandSearch = v; }, ''],
      [function () { return brandCatFilter; }, function (v) { brandCatFilter = v; }, '', say('Category')],
      [function () { return brandNoPrice; }, function (v) { brandNoPrice = v; }, false, yes('No price')]];
    case 'masters:products': return [[function () { return prodSearch; }, function (v) { prodSearch = v; }, ''],
      [function () { return prodCatFilter; }, function (v) { prodCatFilter = v; }, '', say('Category')],
      [function () { return prodNoPrice; }, function (v) { prodNoPrice = v; }, false, yes('No price')]];
    case 'masters:price': return [[function () { return prmSearch; }, function (v) { prmSearch = v; }, ''],
      [function () { return prmCat; }, function (v) { prmCat = v; }, '', say('Category')],
      [function () { return prmBrandF; }, function (v) { prmBrandF = v; }, '', brand],
      [function () { return prmFreqOnly; }, function (v) { prmFreqOnly = v; }, false, yes('Frequent only')],
      [function () { return prmOldOnly; }, function (v) { prmOldOnly = v; }, false, yes('Not updated today')]];
    case 'masters:boms': return [[function () { return bomSearch; }, function (v) { bomSearch = v; }, ''],
      [function () { return _bomTagFilter; }, function (v) { _bomTagFilter = v; }, '', say('Tag')],
      [function () { return bomNoPrice; }, function (v) { bomNoPrice = v; }, false, yes('Unpriced lines')],
      [function () { return _bomAttrFilter; }, function (v) { _bomAttrFilter = v; }, '', _bomFltLabel]];   /* last: favorites saved earlier keep their places */
  }
  return [];
}

/* Group By: rows of the same group sit together under one heading */
var _lhGroup = {};
var _LH_GROUPS = { quotes: [['status', 'Status'], ['customer', 'Customer']], customers: [['type', 'Type'], ['city', 'City'], ['state', 'State']], 'masters:products': [['cat', 'Category']], pricelist: [['cat', 'Category']] };
function _lhGroupKey() {
  var v = _lhView(), k = _lhGroup[v];
  return k && (_LH_GROUPS[v] || []).some(function (g) { return g[0] === k; }) ? k : '';
}
function _lhGroupName(item, k) { var v = String(item[k] || '').trim(); return !v ? 'Not set' : k === 'status' ? stLabel(v) : v; }
function _stOrd(label) { var i = ['Draft', 'Sent', 'Won', 'Lost', 'Void'].indexOf(label); return i < 0 ? 9 : i; }   // Group By Status follows the flow, not the alphabet
function lhGroupSort(list) {
  var k = _lhGroupKey(); if (!k) return list;
  return list.map(function (x, i) { return [_lhGroupName(x, k), i, x]; })
    .sort(function (a, b) { return (k === 'status' ? _stOrd(a[0]) - _stOrd(b[0]) : 0) || a[0].localeCompare(b[0]) || a[1] - b[1]; }).map(function (r) { return r[2]; });
}
function lhGroupHead(item, prev, cols, all) {
  var k = _lhGroupKey(); if (!k) return '';
  var name = _lhGroupName(item, k); if (prev && _lhGroupName(prev, k) === name) return '';
  return '<tr class="lh-grp"><td colspan="' + Safe.num(cols, 1) + '">' + Safe.esc(name) + ' (' + Safe.num(all.filter(function (x) { return _lhGroupName(x, k) === name; }).length, 0) + ')</td></tr>';
}
function lhGroupSet(k) { var v = _lhView(); _lhGroup[v] = _lhGroup[v] === k ? '' : k; if (PAGE === 'quotes') qPage = 0; go(PAGE); }

/* chips inside the search box */
function _lhChipsHtml() {
  var chip = function (text, code) { return '<span class="lh-chip"><span class="lh-chip-t" title="' + Safe.attr(text) + '">' + Safe.esc(text) + '</span><button type="button" class="lh-chip-x" data-lh-close aria-label="' + Safe.attr('Remove filter ' + text) + '" onclick="' + code + '">&#215;</button></span>'; };
  var out = _lhFields(_lhView()).map(function (f, i) {
    var v = f[0](); return f[3] && v !== f[2] && v !== '' && !(f[4] && f[4](v)) ? chip(typeof v === 'string' ? v.split('|').map(function (x, j) { var s = String(f[3](x)); return j ? s.replace(/^[^:]+: /, '') : s; }).join(', ') : f[3](v), 'lhChipX(' + Safe.num(i, 0) + ')') : '';
  }).join('');
  var k = _lhGroupKey();
  if (k) out += chip('Group By: ' + _LH_GROUPS[_lhView()].filter(function (g) { return g[0] === k; })[0][1], 'lhGroupSet(_lhGroupKey())');
  return out;
}
function lhChipX(i) {
  var f = _lhFields(_lhView())[i]; if (!f) return;
  f[1](f[2]); if (PAGE === 'quotes') qPage = 0; go(PAGE);
}

/* Favorites: search + filters + group under a name, kept in this browser per company and user */
function _lhFavKey() { return 'ms_fav_' + CURRENT_COMPANY_ID + '_' + ((CURRENT_USER && CURRENT_USER.id) || ''); }
function _lhFavAll() {
  var o = null; try { o = Safe.parseJSON(localStorage.getItem(_lhFavKey()) || '{}', null); } catch (e) { /* storage blocked */ }
  return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
}
function _lhFavList(view) { var l = _lhFavAll()[view]; return Array.isArray(l) ? l.filter(function (x) { return x && typeof x.n === 'string' && Array.isArray(x.v); }) : []; }
function _lhFavStore(view, list) {
  var all = _lhFavAll(); all[view] = list;
  try { localStorage.setItem(_lhFavKey(), JSON.stringify(all)); return true; } catch (e) { toast('This browser could not keep the favorite.', 'warning'); return false; }
}
function lhFavSave() {
  var el = document.getElementById('lh-favname'), name = String((el && el.value) || '').trim().slice(0, 40), view = _lhView();
  if (!name) { toast('Type a name for the favorite.', 'warning'); if (el) { el.hidden = false; el.focus(); } return; }
  var had = _lhFavList(view).some(function (x) { return x.n === name; });
  var list = _lhFavList(view).filter(function (x) { return x.n !== name; });
  list.push({ n: name, v: _lhFields(view).map(function (f) { return f[0](); }), g: _lhGroupKey() });
  if (_lhFavStore(view, list.slice(-12))) {
    var sb = document.querySelector('#tbar-flt input.lh-search');                                 // the page is drawn again: the cursor goes back to the search box
    if (sb && sb.id) { _osbKeep = { id: sb.id, s: sb.value.length, e: sb.value.length, pg: PAGE }; _osbFiring = true; }
    try { go(PAGE); } finally { _osbFiring = false; }
    toast((had ? 'Replaced the saved view "' : 'Saved view "') + name + '" (kept in this browser).', 4000);
  }
}
function lhFavAsk() {   // first press shows the name box, the next press saves
  var el = document.getElementById('lh-favname');
  if (el && el.hidden) { el.hidden = false; el.focus(); return; }
  lhFavSave();
}
function lhFavApply(i) {
  var view = _lhView(), fav = _lhFavList(view)[i]; if (!fav) return;
  _lhFields(view).forEach(function (f, n) { f[1](typeof fav.v[n] === typeof f[2] ? fav.v[n] : f[2]); });
  _lhGroup[view] = typeof fav.g === 'string' ? fav.g : '';
  if (PAGE === 'quotes') qPage = 0;
  go(PAGE);
}
function lhFavDel(i) {
  var view = _lhView(), list = _lhFavList(view); if (!list[i]) return;
  list.splice(i, 1); if (_lhFavStore(view, list)) go(PAGE);
}
function lhClearAll() {   // search + filters + group of this list, with the same field table the chips and favorites use
  var view = _lhView();
  _lhFields(view).forEach(function (f) { f[1](f[2]); });
  _lhGroup[view] = '';
  if (PAGE === 'quotes') qPage = 0;
  go(PAGE);
}
function _lhPanelExtra() {
  var view = _lhView(); if (!_lhFields(view).length) return '';
  var cur = _lhGroupKey(), groups = _LH_GROUPS[view] || [];
  var g = !groups.length ? '' : '<div class="lh-col"><div class="tb-exp-head lh-ch">' + svgIcon('layers', 16) + '<span>Group By</span></div>' + (groups.length ? groups.map(function (x) {
    var on = cur === x[0];
    return '<button type="button" class="lh-row' + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="lhGroupSet(\'' + x[0] + '\')"><span class="lh-rl"><span class="lh-rk">' + (on ? svgIcon('check', 16) : '') + '</span>' + Safe.esc(x[1]) + '</span></button>';
  }).join('') : '<div class="lh-empty">Nothing to group by on this list.</div>') + '</div>';
  var favs = _lhFavList(view);
  return g + '<div class="lh-col"><div class="tb-exp-head lh-ch">' + svgIcon('star', 16) + '<span>Favorites</span></div>' + (favs.length ? favs.map(function (x, i) {
    return '<div class="lh-fav"><button type="button" class="lh-row lh-fav-go" data-lh-close title="' + Safe.attr(x.n) + '" onclick="lhFavApply(' + Safe.num(i, 0) + ')"><span class="lh-rl">' + Safe.esc(x.n) + '</span></button>' +
      '<button type="button" class="lh-fav-x" title="' + Safe.attr('Delete favorite ' + x.n) + '" aria-label="' + Safe.attr('Delete favorite ' + x.n) + '" onclick="lhFavDel(' + Safe.num(i, 0) + ')">&#215;</button></div>';
  }).join('') : '<div class="lh-empty">No saved views yet.</div>') +
    '<div class="lh-save"><input id="lh-favname" type="text" hidden maxlength="40" aria-label="Name of the favorite" placeholder="Name this search" autocomplete="off" onkeydown="if(event.key===\'Enter\')lhFavSave()">' +
    '<button type="button" class="lh-link" onclick="lhFavAsk()">Save current search</button></div>' +
    '<button type="button" class="lh-link lh-clearall" data-lh-close onclick="lhClearAll()">Clear filters</button></div>';
}
/* a menu always stays inside the screen (rule 28) */
function _fitPop(p) {
  if (!p || !p.getBoundingClientRect || typeof window === 'undefined') return;
  p.style.transform = ''; p.style.maxHeight = ''; p.style.width = ''; p.style.minWidth = '';
  var de = document.documentElement || {}, w = de.clientWidth || window.innerWidth, h = de.clientHeight || window.innerHeight;   // the page scrollbar is not free room
  var r = p.getBoundingClientRect();
  if (r.width > w - 24) { p.style.width = p.style.minWidth = (w - 24) + 'px'; r = p.getBoundingClientRect(); }
  var dx = r.right > w - 12 ? w - 12 - r.right : (r.left < 12 ? 12 - r.left : 0);
  if (dx) p.style.transform = 'translateX(' + Math.round(dx) + 'px)';
  p.style.maxHeight = Math.max(160, Math.floor(h - r.top - 8)) + 'px';
}
function _lhSync() {
  Array.prototype.forEach.call(document.querySelectorAll('.lh-dd') || [], function (d) {
    var on = d.getAttribute('data-lh') === _lhOpen;
    d.classList.toggle('open', on);
    Array.prototype.forEach.call(d.querySelectorAll('[data-lh-toggle]'), function (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    if (on) _fitPop(d.querySelector('.lh-pop'));
  });
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var b = t.closest('[data-lh-toggle]');
    if (b) { var k = b.getAttribute('data-lh-toggle'); _lhOpen = _lhOpen === k ? '' : k; }
    else if (t.closest('[data-lh-close]') || !t.closest('.lh-dd')) { if (!_lhOpen) return; _lhOpen = ''; }
    else return;
    _lhSync();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !_lhOpen) return;
    var b = document.querySelector('.lh-dd.open .lh-btn');
    _lhOpen = ''; _lhSync(); if (b) b.focus();
  });
  document.addEventListener('toggle', function (e) {          // the Quick actions list, kept inside the screen too
    var d = e.target; if (d && d.open && d.classList && d.classList.contains('tb-exp')) _fitPop(d.querySelector('.tb-exp-pop'));
  }, true);
}

/* the title line buttons of a page: New (and Save while editing) outside, everything else in ONE "Quick actions" list (rule 22).
   cls / click / icon / label / id are literals written here (click = constant handler code, never data) */
function _headerActs(pg) {
  const _tb = function(cls, click, icon, label, id) { return '<button type="button" class="'+Safe.attr(cls)+'"'+(id?' id="'+Safe.attr(id)+'"':'')+(click?' onclick="'+Safe.raw(click)+'"':'')+'>'+svgIcon(icon)+'<span class="tbar-lbl">'+esc(label)+'</span></button>'; };
  const _qa = function (items, n, cls, lbl) {
    if (!items.length) return '';
    var count = items.filter(function (i) { return i[0]; }).length;
    return '<details class="tb-exp tb-qa' + (cls ? ' ' + cls : '') + ' tb-gear"><summary class="btn btn-secondary" title="' + esc(lbl || 'Actions') + '" aria-label="' + esc(lbl || 'Actions') + (n ? ', ' + Safe.num(n, 0) + ' selected' : '') + '">' + svgIcon('gear') + (n ? '<span class="tb-n">' + Safe.num(n, 0) + '</span>' : '') + '</summary><div class="tb-exp-pop' + (count > 7 ? ' two' : '') + '">'
      + items.map(function (i) {
        if (!i[0]) return '<div class="tb-exp-head">' + esc(i[1]) + '</div>';
        return '<button type="button" class="btn btn-secondary" onclick="var d=this.closest(\'details\');d.open=false;d.querySelector(\'summary\').focus();' + Safe.raw(i[0]) + '">' + esc(i[1]) + '</button>';
      }).join('') + '</div></details>';
  };
  const canEdit = function () { return _userCan('edit_masters'); };
  if (pg === 'dash') return _tb('btn btn-primary','newQuote()','plus','New quote') + (_activityVisible() ? _qa([['showActivityLog()','Activity']], 0, 'tb-phone') : '');
  if (pg === 'build') return _tb('btn btn-secondary no-print tb-new','newQuote()','plus','New quote') + _tb('btn btn-secondary no-print','saveQuote()','save','Save') + _tb('btn btn-secondary no-print','printWithBOMSelector()','print','Print / PDF');
  if (pg === 'quotes') return _tb('btn btn-primary','newQuote()','plus','New quote') + _qa([['openTmplPicker()','Start from a template'], ['exportQuotesList()', _qFiltered() && !_serverMode() ? 'Export the ' + _qList().length + ' quotes shown (CSV)' : 'Export all quotes (CSV)']]);
  if (pg === 'purchase') return _qa([['exportPurchaseCSV()','Export report (CSV)']].concat(_serverMode() && window.ExportSrv && window.ExportSrv.canExport() ? [["window.ExportSrv.run('purchase-orders-lines')",'Export item lines (CSV)']] : []));
  if (pg === 'price') return _tb('btn btn-primary','addPriceMo()','plus','Add price') + _qa([['exportPriceCSV()','Export report (CSV)']].concat(canEdit() ? [["importMastersCSV('prices')",'Import prices (CSV)'], ["downloadMastersTemplate('prices')",'Sample file: Prices (CSV)']] : []));
  if (pg === 'pricelist') {
    var addProd = _tb('btn btn-primary','openPriceLines()','plus','Add product');
    if (typeof _plPrmOn === 'function' && _plPrmOn()) return addProd;
    var more = (typeof _plCanPrm === 'function' && _plCanPrm() ? [["plSetTab('manage')",'Price changes: log and analytics']] : []).concat(canEdit() ? [['addBrand()','Add brand'], ["exportMastersCSV('products')",'Export products (CSV)'], ["importMastersCSV('products')",'Import products (CSV)'], ["downloadMastersTemplate('products')",'Sample file: Products (CSV)'], ["exportMastersCSV('prices')",'Export prices for import (CSV)'], ["importMastersCSV('prices')",'Import prices (CSV)'], ["downloadMastersTemplate('prices')",'Sample file: Prices (CSV)']] : []);
    /* the selection actions (Set price, Clear prices, Frequent, Category, Hide / Show, Export) are the bulk bar above the table (js/bulk.js) */
    return addProd + _qa([["plSetView('pivot')",'Quick edit prices'], ['openCustomerPricelist()','Customer price list'], ['savePricelistTpl()','Save current prices'], ['exportPricelistCSV()','Export report (CSV)']].concat(more)) + _tb('btn btn-secondary','printPricelist()','print','Print / PDF');
  }
  if (pg === 'masters') {
    /* the gear lists only what belongs to the tab on screen (Brands tab: brands; BOM Manager tab: groups and templates); each kind stays reachable from its own tab */
    var kinds = [['brands', 'Brands'], ['products', 'Products'], ['prices', 'Prices'], ['boms', 'BOMs']].filter(function (k) { return k[0] === mTab; });
    var kit = mTab === 'kits';
    return _tb('btn btn-primary', kit ? 'kitEdit(\'\')' : '', 'plus', kit ? 'New kit' : 'Add', kit ? '' : 'm-addbtn') + (kit ? '' : _qa((mTab === 'boms' ? (typeof BomLib !== 'undefined' && BomLib.canOpen() ? [['blOpen()','From past quotes']] : []).concat([['openBomGroupManager()','Manage groups']]) : []).concat(canEdit()
      ? kinds.map(function (k) { return ["exportMastersCSV('" + k[0] + "')", 'Export ' + k[1].toLowerCase() + ' (CSV)']; }).concat(kinds.reduce(function (a, k) { return a.concat([["importMastersCSV('" + k[0] + "')", 'Import ' + k[1].toLowerCase() + ' (CSV)'], ["downloadMastersTemplate('" + k[0] + "')", 'Sample file: ' + k[1] + ' (CSV)']]); }, [])) : [])));
  }
  if (pg === 'settings') return _qa([["var a=document.querySelector('#cnt details.adv');if(a){a.open=true;(document.getElementById('set-backup-h')||a).scrollIntoView();}",'Backup, export and import']], 0, '', 'Backup, export and import');
  if (pg === 'customers') return _tb('btn btn-primary','openAddCustomer()','plus','Add customer') + _qa(canEdit() ? [['exportCustomersCSV()','Export report (CSV)']] : [], 0, '', 'More actions (export)');
  return '';
}
/* selected rows changed: the Quick actions button shows how many (rule 29) */
function _qaRefresh() {
  var ta = document.getElementById('tbar-acts');
  if (ta && typeof PAGE === 'string') ta.innerHTML = Safe.raw(_headerActs(PAGE));
}

/* The address bar follows the page ("#/customers"): F5 comes back to the same page and Back / Forward step between pages.
   Only "#/<page>" is ours: the Demo & instructions ids and the password-recovery link use other hashes and are never touched. */
var _hashBusy = false;
/* BOM Manager and Kit Manager are tabs of the masters page with their own address ("#/boms", "#/kits"); "#/masters" is the Master Table */
var _TAB_ROUTES = { boms: 1, kits: 1 };
function _routeOf(pg) { return pg === 'masters' && _TAB_ROUTES[mTab] === 1 ? mTab : pg; }
function _hashPageOf(h) {
  var m = /^#\/([a-z]+)$/.exec(String(h || ''));
  return m && (_TAB_ROUTES[m[1]] === 1 || (Object.prototype.hasOwnProperty.call(META, m[1]) && m[1] !== 'build')) ? m[1] : '';
}
function _hashWrite(pg, prev) {
  if (_hashBusy || !CURRENT_USER || typeof location === 'undefined' || typeof history === 'undefined' || !history.pushState || !Object.prototype.hasOwnProperty.call(META, pg)) return;
  var want = '#/' + _routeOf(pg);
  try {
    if (location.hash === want) return;
    if ((prev === pg && pg !== 'masters') || !_hashPageOf(location.hash)) history.replaceState(null, '', location.pathname + location.search + want);
    else history.pushState(null, '', location.pathname + location.search + want);
  } catch (e) { /* the address bar is a convenience only */ }
}
/* the page the address asks for, if this person may open it; otherwise the Dashboard (no message: it is only a restored address) */
function _bootPage() {
  var r = '';
  try { r = _hashPageOf(typeof location !== 'undefined' ? location.hash : ''); } catch (e) { r = ''; }
  var pg = _TAB_ROUTES[r] === 1 ? 'masters' : r;
  if (!pg || !_pageAllowed(pg)) return 'dash';
  if (pg === 'masters') {                               // the address also picks the tab
    var tab = _TAB_ROUTES[r] === 1 ? r : (_TAB_ROUTES[mTab] === 1 ? 'brands' : mTab);
    if (tab !== mTab) { if (tab === 'boms') bomSearch = ''; mTab = tab; }
  }
  return pg;
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('popstate', function () {
  if (!CURRENT_USER) return;
  var was = _routeOf(PAGE), pg = _bootPage(); if (!pg || _routeOf(pg) === was) return;
  _hashBusy = true;
  try {
    if (pg === PAGE) {                                  // between the tabs of the masters page: start clean, as the menu does
      if (typeof BomLib !== 'undefined' && BomLib.isOpen && BomLib.isOpen() && BomLib.close) BomLib.close();
      if (typeof bulkLeave === 'function') bulkLeave(pg);
      window._goTop = true;
    }
    go(pg);
  } finally { _hashBusy = false; }
  try { var now = '#/' + _routeOf(PAGE); if (location.hash !== now) history.replaceState(null, '', location.pathname + location.search + now); } catch (e) { /* ignore */ }
});
function go(pg) {
  if (!_pageAllowed(pg)) {
    if (CURRENT_USER) toast(ADMIN_PAGES[pg] ? 'Only an admin can open this page. Ask an administrator.' : 'Your role cannot open this page. Ask an administrator if you need it.', 'warning');
    pg = 'dash';
  }
  if (!_osbFiring) { clearTimeout(_osbTimer); _osbKeep = null; }   // a pending search redraw must not pull the user back to the old page
  var _prevPage = PAGE;
  /* leaving a Company Profile with typed, unsaved changes: ask first (Stay / Leave) */
  if (_prevPage === 'profile' && pg !== 'profile' && _coUnsaved && CURRENT_USER && !window._coLeaveOk && typeof askConfirm === 'function') {
    askConfirm('Your Company Profile changes are not saved yet. Leave this page and lose them?', { title: 'Unsaved Company Profile', okLabel: 'Leave', cancelLabel: 'Stay', focus: 'cancel' }, function () { window._coLeaveOk = true; try { go(pg); } finally { window._coLeaveOk = false; } });
    return;
  }
  /* leaving the quote editor with edits that are not saved: Save / Discard / Stay (Stay is the default and Esc). A menu click must not lose work silently. */
  if (_prevPage === 'build' && pg !== 'build' && CURRENT_USER && !window._bldLeaveOk && !_osbFiring && typeof askConfirm === 'function' && typeof _bldDirty === 'function' && _bldDirty()) {
    askConfirm(_bldName() + ' has changes that are not saved yet.', { title: 'Leave this quote?', okLabel: 'Save quote', cancelLabel: 'Stay', focus: 'cancel',
      extra: { label: 'Discard changes', run: function () { autoSaveClear(); _resetBuilder(); window._bldLeaveOk = true; try { go(pg); } finally { window._bldLeaveOk = false; } } } },
      function () { saveQuote(); });
    return;
  }
  /* a click inside a page (tick a box, change a filter) redraws the same page: the screen stays where the user scrolled it.
     Menu moves, pager buttons and a page change start at the top. */
  var _cntEl = document.getElementById('cnt'), _keepY = (_prevPage === pg && !window._oMenuNav && !window._goTop && _cntEl) ? _cntEl.scrollTop : 0;
  window._goTop = false;
  if (_prevPage !== pg) _lhOpen = '';
  if (_prevPage !== pg && typeof bulkLeave === 'function') bulkLeave(_prevPage);        // rows ticked on the page we leave are not ticked when we come back
  if (typeof closeNotes === 'function') closeNotes();
  PAGE = pg;
  _hashWrite(pg, _prevPage);
  if (_prevPage === 'profile' && pg !== 'profile') _warnUnsavedProfile();
  var _isBoms = pg === 'masters' && mTab === 'boms';
  var _isKits = pg === 'masters' && mTab === 'kits';
  var _bcLabel = _isBoms ? 'BOM Manager' : _isKits ? 'Kit Manager' : (typeof META!=='undefined'&&META[pg]&&META[pg][0])?META[pg][0]:pg.charAt(0).toUpperCase()+pg.slice(1);
  _bcPush(pg, _bcLabel);
  /* a saved quote is listed by its number and customer ("Q-0006 · Sun Fields"); a new one is just "New Quote" (its number is only a suggestion until it is saved) */
  if(typeof _trackRecent==='function') _trackRecent(pg, (pg==='build' && typeof BLD!=='undefined' && BLD && BLD._origId && BLD.qno) ? String(BLD.qno) + (BLD.customer ? ' \u00b7 ' + String(BLD.customer).slice(0, 40) : '') : _bcLabel);
  document.querySelectorAll('.sni,.ni').forEach(n => { n.classList.remove('on'); n.removeAttribute('aria-current'); });
  const ni = document.getElementById('sni-' + (_isBoms ? 'boms' : _isKits ? 'kits' : pg === 'price' ? 'pricelist' : pg));
  if (ni) { ni.classList.add('on'); ni.setAttribute('aria-current', 'page'); }

  const [t, s] = _isBoms ? ['BOM Manager', 'Ready box templates'] : _isKits ? ['Kit Manager', 'Sets of BOMs'] : pg === 'price' ? ['Product Manager', META.price[1]] : META[pg] || [pg, ''];
  var _tw=document.getElementById('tbar-wrap');
  var _tbt=document.getElementById('tbt'); if(_tbt) _tbt.textContent = t;
  var _tbs=document.getElementById('tbs'); if(_tbs) _tbs.textContent = s;
  if(_tw) { _tw.style.display=(t)?'flex':'none'; }
  _updateCounts();

  const renders = { dash:rDash, build:rBuild, quotes:rQuotes, purchase:rPurchase, price:rPrice, masters:rMasters, pricelist:rPricelist, users:rManageUsers, companies:rManageCompanies, profile:rProfile, settings:_rAppSettings, customers:rCustomers };
  if (pg==='masters' && _prevPage!=='masters') bomSearch = '';
  // every page renderer returns MARKUP in which each stored value was escaped by its builder (esc / Safe.*)
  var _render = Object.prototype.hasOwnProperty.call(renders, pg) ? renders[pg] : rDash;
  document.getElementById('cnt').innerHTML = `<div class="fin">${Safe.raw(_render())}</div>`;
  _lhMount();                     // before the focus comes back: a moved search box would lose it
  if (pg === 'build' && typeof BLD === 'object' && BLD) {
    var _bq = BLD._origId ? _byId(DB.quotes, BLD._origId) : null;
    if (_bq && _tbt) _tbt.textContent = _bq.qno;
    var _slot = document.getElementById('tbar-flt');
    if (_slot) _slot.innerHTML = !_bq ? '' : Safe.raw('<span class="lh-stage-ro" title="Status of this quote. Change it from the Quotes list.">Status: ' + esc(stLabel(_bq.status)) + '</span>');
  }
  _osbRestoreFocus();
  if (_lhOpen) _lhSync();
  if(pg==='dash' && typeof drawDashCharts==='function') setTimeout(drawDashCharts, 60);
  _bcRender();
  _afterRender(pg);
  /* a new page: the keyboard (and a screen reader) starts at its title, not on the menu item that was pressed or the top of the page */
  if (_prevPage !== pg && !_osbFiring && CURRENT_USER && !_overlayOpen()) { var _h1 = document.getElementById('tbt'); if (_h1 && _h1.focus) { try { _h1.focus({preventScroll: true}); } catch (e) { /* focus is a convenience */ } } }
  if (_prevPage !== pg) { var _c0 = document.getElementById('cnt'); if (_c0) { try { _c0.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { _c0.scrollTop = 0; } } }      // a new page starts at the top
  if (_keepY > 0) { var _c2 = document.getElementById('cnt'); if (_c2) { try { _c2.scrollTo({ top: _keepY, behavior: 'instant' }); } catch (e) { _c2.scrollTop = _keepY; } } }
  if (typeof bulkAfterRender === 'function') bulkAfterRender();
  if (typeof qStRefocus === 'function') qStRefocus();                          // the bulk bar and the select-all box follow the ticked rows
  if (_prevPage !== pg && !_osbFiring && typeof SrvSales !== 'undefined' && SrvSales.on()) setTimeout(function(){ SrvSales.enter(pg); }, 0);   // another person's work shows up

  var _ta = document.getElementById('tbar-acts');
  if (_ta) { _ta.innerHTML = Safe.raw(_headerActs(pg)); }   // constant toolbar buttons (see _headerActs)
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
/* the Export / Import list closes when the user clicks elsewhere */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function (e) {
  Array.prototype.forEach.call(document.querySelectorAll('details.tb-exp[open]') || [], function (d) { if (!d.contains(e.target)) d.open = false; });
});
/* Escape closes it too and the keyboard goes back to its button */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  Array.prototype.forEach.call(document.querySelectorAll('details.tb-exp[open]') || [], function (d) { d.open = false; var s = d.querySelector('summary'); if (s) s.focus(); });
  Array.prototype.forEach.call(document.querySelectorAll('details.row-menu[open]') || [], function (d) { d.open = false; var s = d.querySelector('summary'); if (s) s.focus(); });
});
/* lists whose "..." menu is placed by the screen (fixed, up or down as there is room) */
var _ROW_MENU_TABLES = 'table.q-table, table.m-brands, table.m-prods, table.m-names';
/* the "..." menu of a list row (phone): a click outside, on another row's "...", or on one of its own actions closes it (capture phase: the row's stopPropagation does not hide the click) */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function (e) {
  var t = e.target, own = t && t.closest ? t.closest('details.row-menu') : null, pick = t && t.closest ? t.closest('.menu-item') : null;
  Array.prototype.forEach.call(document.querySelectorAll('details.row-menu[open]') || [], function (d) { if (d !== own || pick) d.open = false; });
  var sm = pick && own && own.closest(_ROW_MENU_TABLES) ? own.querySelector('summary') : null; if (sm && sm.focus) sm.focus();      // the picked item is gone: the keyboard stays on this row's "..."
}, true);
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('toggle', function (e) {
  var d = e.target, p = d && d.open && window.innerWidth >= 768 && d.closest && d.closest(_ROW_MENU_TABLES) ? d.querySelector('.row-menu-pop') : null; if (!p) return;
  p.style.cssText = 'position:fixed;overflow-y:auto;';
  var b = d.firstElementChild.getBoundingClientRect(), h = window.innerHeight, up = h - b.bottom < p.offsetHeight + 12 && b.top > h - b.bottom;
  p.style.right = Math.max(8, document.documentElement.clientWidth - b.right) + 'px';
  p.style.top = up ? 'auto' : (b.bottom + 4) + 'px'; p.style.bottom = up ? (h - b.top + 4) + 'px' : 'auto';
  p.style.maxHeight = ((up ? b.top : h - b.bottom) - 12) + 'px';
}, true);
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('scroll', function (e) {      // that menu does not move with its row: a scroll closes it
  if (e.target && e.target.closest && e.target.closest('.row-menu-pop')) return;
  Array.prototype.forEach.call(document.querySelectorAll('details.row-menu[open] > .row-menu-pop[style]') || [], function (p) { p.parentNode.open = false; });
}, true);
/* progress bars are drawn as plain divs: name them for a screen reader (role, 0-100, current value from the bar width) */
function _decorateBars() {
  Array.prototype.forEach.call(document.querySelectorAll('.progress-bar:not([role])'), function (b) {
    var w = parseFloat(b.style && b.style.width);
    b.setAttribute('role', 'progressbar'); b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', '100');
    b.setAttribute('aria-valuenow', String(isFinite(w) ? Math.round(w) : 0));
    if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', 'Progress');
  });
}
/* many BOMs: the page is drawn again with the tab strip at its start, so bring the open BOM's tab into view */
function _bomTabInView() {
  var on = document.querySelector('#cnt .bom-tab.on'), box = on && on.parentNode;
  if (!box || !box.getBoundingClientRect) return;
  var t = on.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (t.left < b.left || t.right > b.right) box.scrollLeft += t.left - b.left - 8;
}
function _afterRender(pg) {
  try {
    _decorateBars();
    if (pg !== 'build') _asText('');
    var slot = document.getElementById('tbar-steps');       // the step bar sits in the title line, not on an empty strip of its own
    if (slot) { slot.innerHTML = ''; var st = pg === 'build' && document.querySelector('#cnt .o_form_statusbar.wiz'); if (st && slot.appendChild) slot.appendChild(st); }
    if (pg === 'build') _gstRateNote();
    if (pg === 'build') _bomTabInView();
    if (pg === 'settings') { var full = document.querySelector('#cnt details.adv #storage-warn'); if (full && full.closest) full.closest('details').open = true; }   // a "storage is full" warning is never folded away
    if (pg === 'purchase') {
      _purDlgRefresh();      // the items window of one order, when it is open
      var boxes = _purSteps();
      /* typing quantities down the list: after the page is drawn again the cursor is where the person was going (see _rcvdKeepFocus) */
      if (_rcvdGo) {
        var g = _rcvdGo; _rcvdGo = null;
        var tb = Array.prototype.filter.call(boxes || [], function (b) { return b.dataset && !b.dataset.f && String(b.dataset.id) === String(g.id) && +b.dataset.ii === g.ii; })[0] || null;
        if (tb && tb.focus) { tb.focus(); if (tb.select) tb.select(); }
      }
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


/* the records behind a figure: a list in a popup, each row opens the record */
function drillList(title, head, rows, empty) {
  var body = rows.length ? '<div class="rt-wrap drill"><table class="o_list_table"><thead><tr>'
    + head.map(function (h) { return '<th scope="col"' + (h[1] ? ' class="tx-r"' : '') + '>' + esc(h[0]) + '</th>'; }).join('') + '</tr></thead><tbody class="hov">'
    + rows.map(function (r) { return '<tr' + (r.open ? ' tabindex="0" role="link" data-id="' + esc(r.id) + '" onclick="closeMo();' + r.open + '(this.dataset.id)"' : '') + '>'
        + r.cells.map(function (c, i) { return '<td' + (head[i][1] ? ' class="tx-r mono"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('')
    + '</tbody></table></div>' : '<div class="tx-m">' + esc(empty) + '</div>';
  openDlg(title + ' (' + rows.length + ')', body, null, { width: '720px' });
}
function drillQuotes(kind, title) {
  var is = function (q) { var s = q.status; return kind === 'all' || s === kind || (kind === 'pipeline' && (s === 'draft' || s === 'sent'))
    || (kind === 'margin' && (s === 'sent' || s === 'won')) || (kind === 'decided' && (s === 'won' || s === 'lost')); };
  if (kind === 'won6') {      // the same six months as the chart
    var m0 = _monthsWon(6)[0], from = m0.year + '-' + ('0' + (m0.month + 1)).slice(-2);
    is = function (q) { return q.status === 'won' && String(_wonDateOf(q)).slice(0, 7) >= from; };
  }
  var list = (DB.quotes || []).filter(function (q) { return q.status !== 'void' && is(q); })
    .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  var sum = list.reduce(function (t, q) { return t + (+SalesUtils.quotePayable(q) || 0); }, 0);
  drillList(title.charAt(0).toUpperCase() + title.slice(1) + ' · ₹' + fmtm(sum), [['Quote'], ['Customer'], ['Date'], ['Status'], ['Amount ₹', 1]],
    list.map(function (q) { return { id: q.id, open: 'openQuote', cells: [esc(q.qno), esc(q.customer || '—'), esc(fmtDate(q.date)), stBadge('quote', q.status), '₹' + fmtm(SalesUtils.quotePayable(q))] }; }),
    'No quotes here yet.');
}
function _brandsPriced(pid) { return aB().filter(function (b) { return (DB.prices || {})[b.id + '_' + pid] > 0; }).length; }
function drillProducts(cat, kind) {
  var list = (DB.products || []).filter(function (p) {
    if (cat && p.cat !== cat) return false;
    if (kind === 'priced') return _brandsPriced(p.id) > 0;
    if (kind === 'unpriced') return _brandsPriced(p.id) === 0;
    return true;
  });
  drillList(cat || (kind === 'priced' ? 'Priced products' : kind === 'unpriced' ? 'Unpriced products' : 'All products'), [['Product'], ['Category'], ['Brands with a price', 1]],
    list.map(function (p) { return { id: p.id, open: _userCan('edit_masters') ? 'openAddProductMo' : '', cells: [esc(p.n), esc(p.cat || '—'), String(_brandsPriced(p.id))] }; }),
    'No products here.');
}
/* the brand x product pairs of a category that have no price yet: what a coverage bar is short of (an empty category = all of them) */
function drillMissing(cat) {
  var rows = [];
  (DB.products || []).forEach(function (p) {
    if (cat && p.cat !== cat) return;
    aB().forEach(function (b) { if (!((DB.prices || {})[b.id + '_' + p.id] > 0)) rows.push({ id: p.id, open: _userCan('edit_masters') ? 'openAddProductMo' : '', cells: [esc(p.n), esc(b.n)] }); });
  });
  drillList((cat || 'All products') + ': prices missing' + (rows.length > 300 ? ' (first 300 of ' + rows.length + ')' : ''), [['Product'], ['Brand with no price']], rows.slice(0, 300),
    'Every active brand has a price for every product here.');
}
function drillBrands() {
  var list = (DB.brands || []).filter(function (b) { return b.on; });
  drillList('Active brands', [['Brand'], ['Prices entered', 1]], list.map(function (b) {
    return { id: b.id, cells: [esc(b.n), String((DB.products || []).filter(function (p) { return (DB.prices || {})[b.id + '_' + p.id] > 0; }).length)] }; }), 'No active brands.');
}
function drillCustomers(kind, title) {
  var list = (DB.customers || []).filter(function (c) {
    if (c.archived) return false;
    if (kind === '_docs') return (typeof _docN === 'function') && _docN(c) > 0;
    if (kind === '_pl') return (DB.pricelists || []).some(function (pl) { return pl.assignedTo != null && String(pl.assignedTo) === String(c.id); });
    return !kind || c.type === kind;
  });
  drillList(title, [['Name'], ['Firm'], ['Phone'], ['City']], list.map(function (c) {
    return { id: c.id, open: 'openEditCustomer', cells: [esc(c.name || '—'), esc(c.firm || '—'), esc(c.phone || '—'), esc(c.city || '—')] }; }), 'No customers here.');
}

function rDash() {
  if (!DB.quotes) DB.quotes = [];
  if (!DB.purchases) DB.purchases = [];
  var viewCost = _canViewCost();
  // All dashboard numbers come from one pure function (js/sales-utils.js, tested in tests/sales.test.js):
  // void quotes are ignored, pipeline = draft + sent, markup is weighted.
  var D  = _dashStats();                         // server mode: the figures come from the database (dashboard)
  var St = D.byStatus;
  var ab   = aB();
  var filled = Object.keys(DB.prices).length;
  var poss   = DB.products.length * ab.length;
  var avgM = D.avgMarkup;

  var pipe = [
    {k:'draft',    l:'Draft',    c:St.draft.count,    v:St.draft.value,    cls:'tx-m'},
    {k:'sent',     l:'Sent',     c:St.sent.count,     v:St.sent.value,     cls:'text-info'},
    {k:'won',      l:'Won',      c:St.won.count,      v:St.won.value,      cls:'text-success'},
    {k:'lost',     l:'Lost',     c:St.lost.count,     v:St.lost.value,     cls:'text-danger'}
  ];
  var recent = _liveQuotes().slice().sort(function(a,b){
    var x = String(b.updatedAt||b.savedAt||b.date||''), y = String(a.updatedAt||a.savedAt||a.date||'');
    return x < y ? -1 : x > y ? 1 : 0;
  }).slice(0,6);

  /* a company with no quote and no product yet: the first steps, in the order they are needed (each button only for a role that may open its page) */
  var _gsBtn = function (ok, code, label) { return ok ? '<button type="button" class="btn btn-secondary btn-sm" onclick="' + code + '">' + esc(label) + '</button>' : ''; };
  var getStarted = (!(DB.quotes || []).length && !(DB.products || []).length && !_loadFailed()) ? (
    '<div class="o_card mb4 get-started"><h2 class="card-hdr-title mb2">Get started</h2>' +
    [
      ['1', 'Company Profile', _gsBtn(_userCan('edit_profile') && _pageAllowed('profile'), "go('profile')", 'Open Company Profile')],
      ['2', 'Master Table', _gsBtn(_pageAllowed('masters'), 'openMasterTable()', 'Open Master Table')],
      ['3', 'Product Manager', _gsBtn(_pageAllowed('pricelist'), "go('pricelist')", 'Open Product Manager')],
      ['4', 'BOM Manager', _gsBtn(_pageAllowed('masters'), 'openBomTemplates()', 'Open BOM Manager')],
      ['5', 'New Quote', _gsBtn(_userCan('quote'), 'newQuote()', 'New quote')]
    ].map(function (s) { return '<div class="flex ic g2 jb mb2"><span class="fw6">' + s[0] + '. ' + esc(s[1]) + '</span>' + s[2] + '</div>'; }).join('') +
    (_pageAllowed('masters') ? '' : '<div class="tx-sm tx-m mt2">Ask an administrator or a manager to set up steps 1 to 4.</div>') +
    '</div>') : '';
  var _decided = Safe.num(D.wonCount, 0) + Safe.num(D.lostCount, 0);      // a win rate needs at least one quote that was won or lost

  return `
  ${getStarted}
  <!-- KPI ROW -->
  <h2 class="sr-only">Key figures</h2>
  <div class="o_scorecard_grid stagger-in mb4">
    <div class="o_scorecard" tabindex="0" role="link" onclick="drillQuotes('all','All quotes')" title="Show all quotes in a list" aria-label="Show all quotes in a list">
      <div class="o_scorecard_label" data-info="Total Quotes">Total Quotes</div>
      <div class="o_scorecard_value">${Safe.num(D.total,0)}</div>
    </div>
    <div class="o_scorecard" tabindex="0" role="link" onclick="drillQuotes('pipeline','Draft and sent quotes')" title="Show the draft and sent quotes in a list" aria-label="Show the draft and sent quotes in a list">
      <div class="o_scorecard_label" data-info="Pipeline value (draft + sent)">Pipeline value (draft + sent)</div>
      <div class="o_scorecard_value${D.pipelineValue>0?' is-pos':''}">₹${fmtm(D.pipelineValue)}</div>
    </div>
    <div class="o_scorecard" tabindex="0" role="link" onclick="drillQuotes('won','Won quotes')" title="Show the won quotes in a list" aria-label="Show the won quotes in a list">
      <div class="o_scorecard_label" data-info="Won revenue (incl. GST)">Won revenue (incl. GST)</div>
      <div class="o_scorecard_value${D.wonValue>0?' is-pos':''}">₹${fmtm(D.wonValue)}</div>
      ${_decided ? `<div class="o_scorecard_sub"><span class="badge ${D.winRate>=50?'badge-success':'badge-danger'}">${Safe.num(D.winRate,0)}% win</span></div>` : ''}
    </div>
    ${viewCost ? `
    <div class="o_scorecard" tabindex="0" role="link" onclick="drillQuotes('margin','Sent and won quotes')" title="Weighted margin on cost: sent and won quotes" aria-label="Show the sent and won quotes behind this margin">
      <div class="o_scorecard_label" data-info="Avg. Margin">Avg. Margin</div>
      <div class="o_scorecard_value">${avgM===null?'—':fd(avgM,1)+'%'}</div>
    </div>` : `
    <div class="o_scorecard" tabindex="0" role="link" onclick="drillQuotes('sent','Waiting for answer')" title="Show the quotes waiting for an answer" aria-label="Show the quotes waiting for an answer">
      <div class="o_scorecard_label" data-info="Waiting for answer">Waiting for answer</div>
      <div class="o_scorecard_value">${St.sent.count}</div>
    </div>`}
  </div>

  <!-- RECENT QUOTES -->
  <div class="mb4 dash-row dash-top">
    <!-- Recent Quotes -->
    <div class="o_card o_card_flush">
      <div class="card-hdr">
        <h2 class="card-hdr-title">Recent Quotes</h2>
        <button class="btn btn-secondary" onclick="go('quotes')">All quotes</button>
      </div>
      ${recent.length ? `
      <div class="rt-wrap"><table class="fixed recent-tbl o_list_table">
        <thead><tr>
          <th scope="col" class="w100">Quote</th>
          <th scope="col">Customer</th>
          <th scope="col" class="w120 tx-r">Amount ₹</th>
          <th scope="col" class="w110">Status</th>
        </tr></thead>
        <tbody class="hov">
          ${recent.map(function(q){var cu=String(q.customer||'—'), tt=String(q.title||'').trim(), ti=String(q.project||'').trim()||(/^New (Estimate|Quote)$/.test(tt)?'':tt);return '<tr tabindex="0" role="link" onclick="openQuote(this.dataset.id)" data-id="'+esc(q.id)+'">'+
            '<td><span class="mono fw6 text-primary">'+esc(q.qno)+'</span></td>'+
            '<td class="ell"><div class="fw6 ell" title="'+esc(cu)+'">'+esc(cu)+'</div>'+(ti?'<div class="tx-xs tx-m ell" title="'+esc(ti)+'">'+esc(ti)+'</div>':'')+'</td>'+
            '<td class="mono tx-r fw6">₹'+fmtm(SalesUtils.quotePayable(q))+'</td>'+
            '<td>'+stBadge('quote',q.status)+'</td>'+
          '</tr>';}).join('')}
        </tbody>
      </table></div>` :
      `<div class="dash-none"><span class="fw6">${_loadFailed() ? 'Could not load your quotes' : 'No quotes yet'}</span></div>`}
    </div>

  <!-- PIPELINE (beside Recent Quotes) -->
  <div class="o_card o_card_flush">
    <div class="card-hdr">
      <h2 class="card-hdr-title">Quote Pipeline</h2>
    </div>
    <div class="pipeline">
      ${pipe.map(function(pp){return `
        <div class="pipe" tabindex="0" role="link" onclick="drillQuotes('${Safe.js(pp.k)}','${Safe.js(pp.k)} quotes')" title="Show the ${Safe.attr(pp.l.toLowerCase())} quotes in a list" aria-label="Show the ${Safe.attr(pp.l.toLowerCase())} quotes in a list: ${Safe.num(pp.c,0)}">
          <div class="pipe-n ${Safe.attr(pp.cls)}">${Safe.num(pp.c,0)}</div>
          <div class="pipe-l">${esc(pp.l)}</div>
          <div class="pipe-v">₹${fmtm(pp.v)}</div>
        </div>`;}).join('')}
    </div>
  </div>
  </div>

  ${typeof prmDashHtml === 'function' ? prmDashHtml() : ''}

  <!-- PRICE COVERAGE + ACTIVITY -->
  <div class="gr2 mb4 dash-row">
    <!-- Price Coverage -->
    <div class="o_card">
      <div class="sh mb3">
        <h2 class="sh-title">Price Coverage</h2>
        ${_userCan('edit_masters') && _pageAllowed('pricelist') ? `<button class="btn btn-secondary mh-auto" onclick="go('pricelist')">Open Product Manager</button>` : ''}
      </div>
      ${!_userCan('edit_masters') ? '<div class="tx-sm tx-m">Prices are kept by your manager.</div>' : [...new Set(DB.products.map(function(pp){return pp.cat;}))].map(function(cat){
        var pr=DB.products.filter(function(pp){return pp.cat===cat;});
        var act=Safe.num(priceCoverage()[cat],0);      // computed once per render in masters.js (O(prices)), not once per category x price x product
        var tot=pr.length*ab.length;
        var pct=tot?(act/tot*100):0;
        return '<div class="mb3 drillable" tabindex="0" role="link" data-cat="'+esc(cat)+'" onclick="drillMissing(this.dataset.cat)" title="'+esc('Show the products and brands of '+cat+' that have no price yet')+'" aria-label="'+esc(cat+': '+act+' of '+tot+' prices entered. Show the ones missing.')+'">'+
          '<div class="flex jb tx-sm mb1">'+
            '<span class="fw6 ell" title="'+esc(cat)+'">'+esc(cat)+'</span>'+
            '<span class="tx-xs tx-m" title="Prices entered, out of every active brand for every product of this category">'+act+' of '+tot+' prices</span>'+
          '</div>'+
          '<div class="progress"><div class="progress-bar '+(pct>70?'bg-success':pct>40?'':'bg-danger')+'" style="width:'+pct.toFixed(0)+'%"></div></div>'+
        '</div>';
      }).join('')}
      ${_userCan('edit_masters') ? `<div class="tx-xs tx-m mt1">${filled} prices · ${(poss?filled/poss*100:0).toFixed(1)}% coverage</div>` : ''}
    </div>

    <!-- Activity -->
    <div class="o_card">
      <div class="sh mb3"><h2 class="sh-title">Recent Activity</h2>${(_activityVisible() && (DB.activity||[]).length>8) ? '<button type="button" class="btn btn-secondary mh-auto" onclick="showActivityLog()">See all</button>' : ''}</div>
      <div class="act-scroll">
        ${(DB.activity&&DB.activity.length) ? (DB.activity||[]).slice(0,8).map(function(a){
          return '<div class="act-item">'+
            '<span class="act-dot"></span>'+
            '<div><div class="act-msg">'+esc(a.msg)+'</div><div class="tx-xs tx-m">'+esc(a.ts||'')+'</div></div>'+
          '</div>';
        }).join('') : '<div class="tx-sm tx-m">' + (_activityVisible() ? 'No activity yet' : 'Recent activity is visible to managers and administrators.') + '</div>'}
      </div>
    </div>
  </div>

  <!-- ANALYTICS: canvas charts, each with a table alternative -->
  <div class="o_card o_card_flush">
    <div class="card-hdr"><h2 class="card-hdr-title">Analytics</h2></div>
    <div class="card-body chart-grid">
      <div class="dash-chart-wrap">
        <div class="card-link chart-link" tabindex="0" role="link" onclick="drillQuotes('all','Quotes by status')" title="Show these quotes">
          <h3 class="o_dash_title">Value by status</h3>
          <canvas id="cv-pipeline" tabindex="0" class="drillable" onclick="event.stopPropagation();drillQuotes('all','Quotes by status')" width="300" height="150" role="img" aria-label="Value of quotes by status, bar chart"></canvas>
        </div>
        ${_chartDataBlock('pipeline','Value by status',['Status','Quotes','Value ₹'],
          pipe.map(function(pp){return [pp.l, Safe.num(pp.c,0), '₹'+fmtm(pp.v)];}))}
      </div>
      <div class="dash-chart-wrap">
        <div class="card-link chart-link" tabindex="0" role="link" onclick="drillQuotes('won','Won quotes')" title="Show these quotes">
          <h3 class="o_dash_title">Win Rate</h3>
          <canvas id="cv-donut" tabindex="0" class="drillable" onclick="event.stopPropagation();drillQuotes('decided','Won and lost quotes')" width="150" height="150" role="img" aria-label="Win rate, donut chart: ${Safe.num(D.wonCount,0)} won, ${Safe.num(D.lostCount,0)} lost"></canvas>
        </div>
        ${_chartDataBlock('donut','Win rate',['Result','Quotes'],
          [['Won', Safe.num(D.wonCount,0)], ['Lost', Safe.num(D.lostCount,0)]])}
      </div>
      <div class="dash-chart-wrap">
        <div class="chart-link">
          <h3 class="o_dash_title">Won, last 6 months</h3>
          <canvas id="cv-monthly" tabindex="0" class="drillable" onclick="drillQuotes('won6','Won quotes, last 6 months')" width="260" height="150" role="img" aria-label="Won revenue for the last 6 months, bar chart"></canvas>
        </div>
        ${_chartDataBlock('monthly','Won, last 6 months',['Month','Won ₹'],
          _monthsWon(6).map(function(m){
            return [new Date(m.year, m.month, 1).toLocaleString('en-IN',{month:'short', year:'numeric'}), '₹'+fmtm(m.value)]; }))}
      </div>
    </div>
  </div>`;
}

/* "Show data" under each chart: the same numbers as a table (Q4-18). rows = array of arrays of display strings (escaped here). */
function _chartDataBlock(key, title, head, rows) {
  var k = Safe.attr(key);
  var show = Safe.attr('Show data: '+title);
  return '<button type="button" class="btn btn-secondary icn-btn chart-toggle" aria-expanded="false" aria-controls="cd-'+k+'" data-t="'+Safe.attr(title)+'" title="'+show+'" aria-label="'+show+'" onclick="toggleChartData(\''+Safe.js(key)+'\')">'+svgIcon('table')+'</button>'+
    '<div class="chart-data" id="cd-'+k+'" hidden><table class="mini-tbl"><caption class="sr-only">'+esc(title)+'</caption>'+
    '<thead><tr>'+head.map(function(h,i){return '<th scope="col"'+(i?' class="tx-r"':'')+'>'+esc(h)+'</th>';}).join('')+'</tr></thead>'+
    '<tbody>'+rows.map(function(r){return '<tr>'+r.map(function(c,i){return '<td'+(i?' class="tx-r"':'')+'>'+esc(c)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';
}
function toggleChartData(key) {
  var box = document.getElementById('cd-'+key); if (!box) return;
  var btn = document.querySelector('[aria-controls="cd-'+key+'"]');
  var show = box.hasAttribute('hidden');
  if (show) box.removeAttribute('hidden'); else box.setAttribute('hidden','');
  if (btn) {
    var words = (show ? 'Hide data: ' : 'Show data: ') + (btn.getAttribute('data-t') || '');
    btn.setAttribute('aria-expanded', show ? 'true' : 'false'); btn.setAttribute('title', words); btn.setAttribute('aria-label', words);
  }
}




/* Server mode, role without cost: template rates are never sent to the browser, so "no price here" does not mean "quotes at 0". */
function _ratesHidden() { return typeof SrvSales !== 'undefined' && SrvSales.on() && !_canViewCost(); }
/* Put one brand on a BOM's rows. A row that has a price is left as it was when the new brand has none (it would quote at 0). */
function _applyBrand(bom, bid) {
  var items = (bom && bom.items) || [], kept = 0;
  items.forEach(function (i) {
    var p = gP(bid, i.pid);
    if (!(p > 0) && (effRate(i) > 0 || _ratesHidden())) { kept++; return; }
    i.bid = bid; i.cr = null; i.rate = p;
  });
  if (!kept) { _warnUnpriced(bom, bid); return; }
  var b = gB(bid);
  toast(kept + ' of ' + items.length + ' row' + (items.length !== 1 ? 's' : '') + ' ' + (kept === 1 ? 'has' : 'have') + ' no price for ' + (b ? b.n : 'that brand') + ' and ' + (kept === 1 ? 'was left as it was' : 'were left as they were'), 6000, 'warning');
}
/* How many rows of a BOM have no price (rate 0) for the chosen brand: they would quote at 0, so say it (QA 1, Q1-8). */
function _warnUnpriced(bom, bid) {
  if (_ratesHidden()) return 0;     // this role cannot tell on the screen; the badge and the save question follow the server's figure
  var items = (bom && bom.items) || [], n = items.filter(function(i){ return !(effRate(i) > 0); }).length;
  if (!n) return 0;
  var b = bid ? gB(bid) : null;
  toast(n + ' of ' + items.length + ' row' + (items.length !== 1 ? 's' : '') + ' ' + (n === 1 ? 'has' : 'have') + ' no price' + (b ? ' for ' + b.n : '') + ' and will quote at ₹0: set the rates or pick another brand', 6000, 'warning');
  return n;
}

/* Leaving Configure BOM, or saving: first ask about BOMs that no longer match their template (bomChangeGate, js/masters.js).
   next runs at once when there is nothing to ask. Every place that fills a box from a template
   or a saved quote calls bomMarkSeen, so only the user's own changes are asked about. */
function _bomGate(next) { if (typeof bomChangeGate === 'function') bomChangeGate(next); else next(); }
function stepNav(n) {
  if (n > 1 && !BLD.boms.some(function(b){return (b.items||[]).length>0;})) { toast('No BOM has any item yet. Add a template in step 1 or add a row, then open the next step.', 'warning'); return; }
  if (n > 2) {
    dropEmptyRows(BLD.boms);
    var half = unfinishedRow(BLD.boms);
    if (half) { toast(half, 'warning'); n = 2; }
  }
  var move = function () { BLD.step = n; rBuild.lastStep = 0; go('build'); };
  if (n === 2) move(); else _bomGate(move);
}

// STEP 1 — Template Selection

var _cbOpen = false;     // the cost breakdown starts closed and stays as the user leaves it
function rBreak(rows) {
  if (!rows || !rows.length || !_userCan('view_cost')) return '';
  const cats = {};
  rows.forEach(r => { const p=gPr(r.pid); const c=p?p.cat:'Other'; cats[c]=(cats[c]||0)+r.tot*(r.boxes||1); });
  const tot = Object.values(cats).reduce((a,b)=>a+b,0);
  if (!tot) return '';
  // series colours come from the theme palette (classes chbg-0..5 -> --ch*), so they follow the shared Odoo palette
  return `<div class="dv"></div><details class="cost-bd" ${_cbOpen?'open':''} ><summary class="tx-xs fw6 tx-m mb2" onclick="_cbOpen=!this.parentNode.open">Cost breakdown</summary>
  ${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v],i)=>`<div class="br-r">
    <span class="br-dot chbg-${i%6}"></span>
    <div class="f1 tx-xs truncate">${esc(c)}</div>
    <div class="br-bar"><div class="br-fill chbg-${i%6}" style="width:${(v/tot*100).toFixed(0)}%"></div></div>
    <div class="mono tx-xs tx-r br-amt">\u20b9${fmtm(v)}</div>
  </div>`).join('')}</details>`;
}


// STEP 3 — Pricing & Terms


/* ══════════════════════════════════════════════════════
   QUOTES
══════════════════════════════════════════════════════ */
const STATUSES = ['draft','sent','won','lost'];          // filter chips (void is shown with "Show void")
const EDITABLE_STATUSES = ['draft','sent','won','lost'];              // void by Void
const ST_COL   = QUOTE_ST_CLASS;

function _ensureCounters() {
  if (!DB.counters || typeof DB.counters !== 'object') DB.counters = {};
  if (!(DB.counters.quote >= 0)) DB.counters.quote = 0;
  SalesUtils.migrateQuoteCounters(DB.counters, _quotePrefix());     // one counter per quote prefix (counters.quoteBy)
  return DB.counters;
}
function _nowIso() { return new Date().toISOString(); }
function _userName() { return (CURRENT_USER && CURRENT_USER.name) || 'You'; }

var _Q_PSZ = 25;                                                   // quotes per page
function _qDue(q) { if (_quoteIsClosed(q)) return ''; var d = quoteExpireDays(q); return d === null ? '' : d < 0 ? 'expired' : SalesUtils.isExpiringSoon(d, 7) ? 'soon' : ''; }
/* the quotes the list shows for the current stage, search, due filter and sort (all pages): the list and the bulk bar (js/bulk.js) use the same function, so nothing acts on a row the filters hide */
function _qStatus() { return _fl(qFilter).filter(function (s) { return STATUSES.indexOf(s) >= 0; }).join('|') || 'all'; }
function _qList() {
  var f = _qStatus();
  var _qs = String(qSearch || '').toLowerCase().trim();
  var visible = DB.quotes.filter(function(q){ return qShowVoid || q.status !== 'void'; });
  var due = _qDue;
  var list = visible.filter(function(q){ return f==='all' || _fhas(f, q.status); })
    .filter(function(q){ return !qDue || due(q)===qDue; })
    .filter(function(q){
      if (!_qs) return true;
      var hay = [q.qno,q.customer,q.project,q.title,q.site,q.status].join(' ').toLowerCase();
      if (hay.includes(_qs)) return true;
      if (!/\d/.test(_qs)) return false;
      var pay = SalesUtils.quotePayable(q), amt = [pay.toFixed(2), String(Math.round(pay)), Number(pay).toLocaleString('en-IN', { maximumFractionDigits: 2 })].join(' ');   // an amount: 8511, 8,511 or 8511.50
      return amt.includes(_qs) || amt.replace(/,/g, '').includes(_qs.replace(/,/g, ''));
    })
    .sort(function(a,b){
      var c;
      if (qSortCol === 'qno') c = SalesUtils.compareQuoteNo(a.qno, b.qno);
      else if (qSortCol === 'final') c = SalesUtils.quotePayable(a) - SalesUtils.quotePayable(b);
      else if (qSortCol === 'customer') { var x = String(a.customer||'').toLowerCase(), y = String(b.customer||'').toLowerCase(); c = x<y?-1:x>y?1:0; }
      else { var av = String(a.date||'')+'|'+String(a.savedAt||''), bv = String(b.date||'')+'|'+String(b.savedAt||''); c = av<bv?-1:av>bv?1:0; }
      return qSortDir * c;
    });
  if (typeof lhGroupSort === 'function') list = lhGroupSort(list);
  return list;
}
function rQuotes() {
  var viewCost = _canViewCost(), canAdmin = _canSalesAdmin();
  var f = _qStatus();
  var _qs = String(qSearch || '').toLowerCase().trim();
  var _qPSz = _Q_PSZ;
  var voidCount = DB.quotes.filter(function(q){return q.status==='void';}).length;
  var visible = DB.quotes.filter(function(q){ return qShowVoid || q.status !== 'void'; });
  var due = _qDue;
  var nExp = DB.quotes.filter(function(q){ return due(q)==='expired'; }).length, nSoon = DB.quotes.filter(function(q){ return due(q)==='soon'; }).length;
  var list = _qList();
  var onlyVoid = voidCount > 0 && !qShowVoid && f === 'all' && !_qs && !qDue;          // every quote is void: the list is empty because they are hidden, not because there are none
  var totV = list.reduce(function(s,q){return s+(q.status==='void'?0:SalesUtils.quotePayable(q));},0);
  var totalPages = Math.max(1,Math.ceil(list.length/_qPSz));
  qPage = Math.max(0, Math.min(qPage, totalPages-1));
  if (typeof bulkPageGuard === 'function') bulkPageGuard('quotes', qPage);          // a ticked row stays on its page: another page starts with nothing ticked
  var pageList = list.slice(qPage*_qPSz, (qPage+1)*_qPSz);
  // sortable header: a real button inside the th, aria-sort on the th (Q4-6); the arrow is drawn by CSS (no glyph)
  var sortTh = function(col, label, cls){
    var on = qSortCol===col, st = on ? (qSortDir>0?'ascending':'descending') : 'none';
    return '<th scope="col" class="'+Safe.attr(cls||'')+'" aria-sort="'+st+'"><button type="button" class="th-sort'+(on?' on':'')+'" onclick="qSortBy(\''+col+'\')">'+esc(label)+'<span class="th-arrow" aria-hidden="true"></span></button></th>';
  };
  // phones have no column headers (card rows): the same sorting as a select
  var sortSel = '<label class="lh-f only-phone" data-info="">Sort by<select class="only-phone q-sort" aria-label="Sort quotes" onchange="var v=this.value.split(\':\');qSortCol=v[0];qSortDir=+v[1];qPage=0;go(\'quotes\')">'+
    [['savedAt',-1,'Newest first'],['savedAt',1,'Oldest first'],['qno',-1,'Quote # (high to low)'],['qno',1,'Quote # (low to high)'],['customer',1,'Customer A to Z'],['final',-1,'Amount (high to low)'],['final',1,'Amount (low to high)']].map(function(o){
      return '<option value="'+Safe.attr(o[0]+':'+o[1])+'"'+(qSortCol===o[0]&&qSortDir===o[1]?' selected':'')+'>'+esc(o[2])+'</option>'; }).join('')+'</select></label>';

  var stageSel = '<select class="lh-stage" data-multi data-sel="'+Safe.attr(f)+'" aria-label="Status" onchange="qFilter=this.value;qPage=0;go(\'quotes\')">' + ['all'].concat(STATUSES).map(function(s){
    var cnt = s==='all' ? visible.length : visible.filter(function(q){return q.status===s;}).length;
    return '<option value="'+Safe.attr(s)+'"'+(f===s||(s!=='all'&&_fhas(f,s))?' selected':'')+'>Status: '+esc(stLabel(s))+' ('+cnt+')</option>';
  }).join('') + '</select>';
  var filterBody = '<label class="lh-chk"><input type="checkbox" class="form-check-input"'+(qShowVoid?' checked':'')+' onchange="qShowVoid=this.checked;qPage=0;go(\'quotes\')"> Show void ('+voidCount+')</label>' + sortSel;
  var warn = lhWarn([
    {label:'Expired quotes', n:nExp, on:qDue==='expired', code:"qDue=qDue==='expired'?'':'expired';qPage=0;go('quotes')"},
    {label:'Expiring within 7 days', n:nSoon, on:qDue==='soon', code:"qDue=qDue==='soon'?'':'soon';qPage=0;go('quotes')"}]);

  var poOf = {};                                                  // the quotes that have a live product order (a voided order does not count)
  (DB.purchases || []).forEach(function (p) { if (p && !p.void) poOf[String(p.qid)] = 1; });
  var rows = pageList.map(function(q, qi){
    var isVoid = q.status === 'void', hasPO = !!poOf[String(q.id)];
    var statusCell = _qStCell(q, canAdmin);
    var al = [];
    if (!isVoid && _canEditQuote(q)) al.push({i:'edit',l:'Edit',t:'Edit',f:'editQ'});
    if (isVoid && _isAdmin()) al.push({i:'restore',l:'Restore this voided quote',f:'restoreQuote',c:'',t:'Restore'});
    al.push({i:'print',l:'Print',t:'Print',f:'printQ',c:''});
    if (!isVoid) al.push({i:'share',l:'Share',f:'shareQuote'});
    al.push({i:'clone',l:'Clone',f:'cloneQuote'});
    al.push({i:'note',l:'Notes',f:'openNotes'});
    if (canAdmin && !isVoid) al.push({i:'cart',l:hasPO?'Open product order':'Make product order',f:'genPur',c:hasPO?'has-po':''});   // one icon, two clear meanings: make the order / open the one that exists
    if (canAdmin && !isVoid) al.push({i:'void',l:'Void quote',f:'voidQuote',c:'text-danger'});
    if (!canAdmin && _serverMode() && q.status==='draft' && SalesUtils.canEditQuote(CURRENT_USER?CURRENT_USER.role:'user', CURRENT_USER?CURRENT_USER.id:null, q)) al.push({i:'check',l:'Send quote (mark as sent)',f:'sendMyDraft',c:'',t:'Send'});   // the database lets a user send ITS OWN draft (set_quote_status draft -> sent); the rest of the status list stays with managers
    if (!canAdmin && _canDeleteDraft(q)) al.push({i:'void',l:_serverMode()?'Void my draft':'Delete my draft',f:'hardDeleteDraft',c:'text-danger',t:_serverMode()?'Void':'Delete'});   // server mode: numbers stay gapless, a draft is VOIDED (with a reason), never deleted
    var cu = String(q.customer||'—'), ti = String(q.title||'');
    // a mouse click on the row opens the quote through the same rules as the Edit button (editQ: void / locked / role): shell.js listens for the click. The row is not a tab stop (it holds buttons): the keyboard opens it with the quote number or Edit.
    return (typeof lhGroupHead === 'function' ? lhGroupHead(q, pageList[qi-1], (viewCost?9:8) + (typeof bulkOn === 'function' && bulkOn('quotes') ? 1 : 0), list) : '') + '<tr class="hov cr'+(isVoid?' row-void':'')+'" data-qid="'+esc(q.id)+'">'+
      (typeof bulkRowCk === 'function' ? bulkRowCk('quotes', q.id, q.qno) : '')+
      '<td class="cr-no"><button type="button" class="link-btn mono fw6'+(isVoid?' tx-strike':'')+'" data-id="'+esc(q.id)+'" onclick="openQuote(this.dataset.id)" title="'+esc((isVoid?'View ':'Open ')+q.qno)+'" aria-label="'+esc((isVoid?'View ':'Open ')+q.qno)+'">'+esc(q.qno)+'</button>'+
        (hasPO?' <span class="badge badge-info po-chip" title="This quote has a product order">PO<span class="sr-only"> (has a product order)</span></span>':'')+(isVoid?'':' '+expiryBadge(q))+'</td>'+
      '<td class="ell cr-cu"><div class="fw6 ell" title="'+esc(cu)+'">'+esc(cu)+'</div><div class="tx-xs tx-m ell" title="'+esc(q.project||'')+'">'+esc(q.project||'')+'</div></td>'+
      '<td class="ell cr-ti" title="'+esc(ti)+'">'+esc(ti)+'</td>'+
      '<td class="tx-sm cr-dt">'+esc(fmtDate(q.date)||'')+'</td>'+
      '<td class="mono tx-r fw6 cr-am"'+(viewCost?' title="'+esc('Margin '+_qListMargin(q))+'"':'')+'>₹'+fmtm(SalesUtils.quotePayable(q))+'</td>'+
      (viewCost?'<td class="mono tx-r '+(_qListMargin(q)==='—'?'tx-m':'text-primary')+' cr-mk">'+esc(_qListMargin(q))+'</td>':'')+
      '<td class="mono tx-r tx-sm tx-m cr-di'+(q.discount?'':' no-disc')+'">'+(q.discount?(q.discType==='amount'?'₹'+fmtm(q.discount):esc(q.discount)+'%'):'—')+'</td>'+
      '<td class="cr-st">'+statusCell+'</td>'+
      '<td class="cr-ac">'+rowActions(q.id, al, 'Actions for '+q.qno)+'</td>'+
    '</tr>';
  }).join('');

  return lhTools(
    '<input id="q-search" class="lh-search" type="search" placeholder="Search quotes…" aria-label="Search quotes" value="'+esc(qSearch||'')+'" '+
      'oninput="qSearch=this.value;qPage=0;_osbDefer(this,function(){go(\'quotes\')})" '+
      'onkeydown="if(event.key===\'Escape\'){this.value=\'\';qSearchClear();}" '+
      'autocomplete="off" spellcheck="false">'+
    lhFilter((qShowVoid?1:0)+(qDue?1:0), filterBody, "qDue='';qShowVoid=false;qFilter='all';qPage=0;go('quotes')") +
    stageSel + warn) +
  (list.length===0 && _loadFailed() ? _loadFailed() : list.length===0 ?
    '<div class="o_view_nocontent o_view_nocontent_card">'+
      '<div class="o_view_nocontent_title">'+(onlyVoid?'No active quotes':f!=='all'||_qs||qDue?'No matching quotes':'No quotes yet')+'</div>'+
      (onlyVoid?'<div class="o_nocontent_help">'+Safe.num(voidCount,0)+' void quote'+(voidCount!==1?'s are':' is')+' hidden.</div>':_qs?'<div class="o_nocontent_help">No results for <b>'+esc(_qs)+'</b></div>':(f!=='all'||qDue)?'<div class="o_nocontent_help">No quote has this status or date.</div>':'<div class="o_nocontent_help">Quotes you save will show up here.</div>')+
      '<div class="flex g2 jc mt3">'+(onlyVoid?'<button type="button" class="btn btn-secondary" onclick="qShowVoid=true;qPage=0;go(\'quotes\')">Show void quotes</button>':(f!=='all'||_qs||qDue)?'<button type="button" class="btn btn-secondary" onclick="qFilter=\'all\';qSearch=\'\';qDue=\'\';qPage=0;go(\'quotes\')">Clear filters</button>':
      '<button type="button" class="btn btn-secondary" onclick="newQuote()">'+svgIcon('plus',14)+'New quote</button>')+'</div>'+
    '</div>' :
  '<a class="skip-link" href="#pm-tbody" onclick="return qSkipToList(event)">Skip to the quotes list</a>'+
  (typeof bulkHost === 'function' ? bulkHost('quotes') : '')+
  '<div class="rt-wrap"><table class="cards fixed q-table o_list_table">'+
    '<thead><tr>'+
      (typeof bulkHead === 'function' ? bulkHead('quotes') : '')+
      sortTh('qno','Quote #','w105')+
      sortTh('customer','Customer','w190')+
      '<th scope="col" class="cr-ti">Title</th>'+
      sortTh('savedAt','Date','w96')+
      sortTh('final','Amount ₹','w120 tx-r')+
      (viewCost?'<th scope="col" class="w96 tx-r cr-mk">Margin</th>':'')+
      '<th scope="col" class="w96 tx-r cr-di">Discount</th>'+
      '<th scope="col" class="w110" title="Draft, then Sent when you share it, then Won or Lost">Status</th>'+
      '<th scope="col" class="w270">Actions</th>'+
    '</tr></thead>'+
    '<tbody id="pm-tbody">'+rows+'</tbody>'+
  '</table></div>'+
  '<div class="lh-count">'+list.length+' quote'+(list.length!==1?'s':'')+' · total ₹'+fmtm(totV)+'</div>'+
  (totalPages>1 ? '<div class="pager">'+
    '<button class="btn btn-secondary" onclick="qPage=Math.max(0,qPage-1);_goTop=true;go(\'quotes\')" '+(qPage===0?'disabled':'')+'>'+svgIcon('chevleft',14)+'Prev</button>'+
    '<span class="pager-info">'+(qPage+1)+' of '+totalPages+'</span>'+
    '<button class="btn btn-secondary" onclick="qPage=Math.min('+(totalPages-1)+',qPage+1);_goTop=true;go(\'quotes\')" '+(qPage>=totalPages-1?'disabled':'')+'>Next'+svgIcon('chevright',14)+'</button>'+
  '</div>' : ''));
}


/* a column header: the same column flips its direction, another column starts as it should (numbers and dates newest / highest first, names and quote numbers A to Z) */
function qSortBy(col) {
  if (qSortCol === col) qSortDir *= -1; else { qSortCol = col; qSortDir = (col === 'qno' || col === 'customer') ? 1 : -1; }
  qPage = 0; go('quotes');
}
/* Esc in the search box: the words go, the list is drawn again and the cursor stays in the box (the single-letter shortcuts must not fire from a lost focus) */
function qSearchClear() {
  qSearch = ''; qPage = 0;
  _osbKeep = { id: 'q-search', s: 0, e: 0, pg: 'quotes' }; _osbFiring = true;
  try { go('quotes'); } finally { _osbFiring = false; }
}
/* "Skip to the quotes list": the first control of the first row */
function qSkipToList(e) {
  if (e && e.preventDefault) e.preventDefault();
  var b = document.querySelector('#pm-tbody tr[data-qid] input, #pm-tbody tr[data-qid] button');
  if (b && b.focus) b.focus();
  return false;
}

/* why this quote cannot get this status ('' = it can). One rule for the status list of a row and for the bulk change (js/bulk.js). */
function _qStRefuse(q, st) {
  if (EDITABLE_STATUSES.indexOf(st) >= 0 && EDITABLE_STATUSES.indexOf(q.status) >= 0) return '';
  return q.status === 'void' ? 'it is void' : 'use Void quote for that change';
}
/* the local change of one quote's status: the status, the won date, the time stamp and the Activity log entry (the bulk change calls this for each quote) */
var _Q_ST_FIELDS = ['status', 'wonAt', 'lostReason', 'statusAt', 'updatedAt'];          // what a status change touches (the bulk change and the Undo of a share put these back)
function _qStApply(q, st, reason) {
  var oldSt = q.status;
  q.status = st;
  if (st === 'won') { if (!q.wonAt) q.wonAt = today(); } else { delete q.wonAt; }   // wonAt drives the monthly chart
  reason = st === 'lost' ? String(reason || '').trim().slice(0, 120) : '';           // the optional reason of a Lost quote: in the log line, in the tooltip of the status
  if (reason) q.lostReason = reason; else delete q.lostReason;
  q.updatedAt = _nowIso(); q.statusAt = q.updatedAt;
  log('Quote ' + q.qno + ': ' + oldSt + ' → ' + st + (reason ? ' (' + reason + ')' : ''));
}
/* when the status last changed: the date stored with the change, else the newest status line of the Activity log, else the won date */
function _qStWhen(q) {
  if (q.statusAt) return q.statusAt;
  var a = (DB.activity || []).filter(function (x) { return x && x.at && String(x.msg).indexOf(q.qno) >= 0 && String(x.msg).indexOf('→') >= 0; })[0];
  return a ? a.at : (q.status === 'won' && q.wonAt ? q.wonAt : '');
}
function _qStTitle(q) {
  if (q.status === 'void') return 'Voided' + (q.voidReason ? ': ' + q.voidReason : '');
  var w = _qStWhen(q), s = w ? stLabel(q.status) + ' on ' + fmtDate(w) : '';
  if (q.status === 'lost' && q.lostReason) s += (s ? ': ' : 'Lost: ') + q.lostReason;
  return s;
}
/* the Status cell of a quote row: a menu button for a role that may change the status, the plain pill for the others */
function _qStCell(q, canAdmin) {
  var cell = _qStCell1(q, canAdmin);
  /* the Lost reason is a tooltip on a desktop; a phone or tablet has no hover, so it is written under the status there */
  return q.status === 'lost' && q.lostReason ? cell + '<span class="only-phone st-why tx-xs tx-m">' + esc(q.lostReason) + '</span>' : cell;
}
function _qStCell1(q, canAdmin) {
  var tip = _qStTitle(q);
  if (canAdmin && EDITABLE_STATUSES.indexOf(q.status) >= 0) {
    return '<button type="button" class="st-btn '+Safe.attr(Object.prototype.hasOwnProperty.call(ST_COL,q.status)?ST_COL[q.status]:'st-draft')+'" data-id="'+esc(q.id)+'" aria-haspopup="menu" aria-expanded="false" aria-label="'+esc('Status of '+q.qno+': '+stLabel(q.status)+'. Change status')+'"'+(tip?' title="'+esc(tip)+'"':'')+
      ' onclick="qStMenu(this)" onkeydown="qStBtnKey(event,this)">'+esc(stLabel(q.status))+'<span class="st-caret" aria-hidden="true"></span></button>';
  }
  return '<span'+(tip?' title="'+esc(tip)+'"':'')+'>'+stBadge('quote', q.status)+'</span>';
}
/* the menu of a status button: Draft / Sent / Won / Lost, arrow keys, Escape; a pick goes through updQSt (the one path) */
var _qStBtn = null, _qStFocusId = null;
function qStMenuClose(refocus) {
  var m = document.getElementById('qst-menu'); if (m && m.parentNode) m.parentNode.removeChild(m);
  document.removeEventListener('mousedown', _qStOutside, true); window.removeEventListener('scroll', _qStScroll, true);
  var b = _qStBtn; _qStBtn = null;
  if (b) { b.setAttribute('aria-expanded', 'false'); if (refocus && b.focus) b.focus(); }
}
function _qStOutside(e) { var m = document.getElementById('qst-menu'); if (m && !m.contains(e.target) && !(_qStBtn && _qStBtn.contains(e.target))) qStMenuClose(false); }
function _qStScroll(e) { var m = document.getElementById('qst-menu'); if (!m || !e.target || !m.contains(e.target)) qStMenuClose(false); }
function qStMenu(btn, last) {
  var was = _qStBtn === btn; qStMenuClose(false); if (was) return;
  var q = _byId(DB.quotes, btn.dataset.id); if (!q || !_canSalesAdmin()) return;
  var m = document.createElement('div'); m.id = 'qst-menu'; m.className = 'st-menu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Change status of ' + q.qno);
  m.setAttribute('onkeydown', 'qStMenuKey(event)');
  m.innerHTML = Safe.raw(EDITABLE_STATUSES.map(function (s) {
    return '<button type="button" role="menuitemradio" class="st-item" tabindex="-1" aria-checked="'+(q.status===s?'true':'false')+'" data-id="'+esc(q.id)+'" data-st="'+Safe.attr(s)+'" onclick="qStPick(this.dataset.id,this.dataset.st)">'+esc(stLabel(s))+'</button>';
  }).join('') + '<div class="st-help">Draft, then Sent when you share it, then Won or Lost</div>');
  document.body.appendChild(m);
  var r = btn.getBoundingClientRect(), h = m.offsetHeight || 190, w = m.offsetWidth || 170, vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
  m.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
  m.style.top = (r.bottom + h + 8 > vh && r.top - h - 4 > 8 ? r.top - h - 4 : r.bottom + 4) + 'px';
  btn.setAttribute('aria-expanded', 'true'); _qStBtn = btn;
  document.addEventListener('mousedown', _qStOutside, true); window.addEventListener('scroll', _qStScroll, true);
  var items = m.querySelectorAll('.st-item'), cur = m.querySelector('[aria-checked="true"]') || items[0];
  var f = last ? items[items.length - 1] : cur; if (f && f.focus) f.focus();
}
function qStBtnKey(e, btn) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (_qStBtn !== btn) qStMenu(btn, e.key === 'ArrowUp'); }
}
function qStMenuKey(e) {
  var m = document.getElementById('qst-menu'); if (!m) return;
  var items = Array.prototype.slice.call(m.querySelectorAll('.st-item')), i = items.indexOf(document.activeElement), k = e.key;
  if (k === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  else if (k === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  else if (k === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (k === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); qStMenuClose(true); }
  else if (k === 'Tab') qStMenuClose(false);
}
function qStPick(id, st) {
  var b = _qStBtn; qStMenuClose(false);
  var q = _byId(DB.quotes, id); if (!q) return;
  if (SalesUtils.normStatus(st) === q.status) { if (b && b.focus) b.focus(); return; }
  _qStFocusId = id;                                           // the list is drawn again: the focus goes back to this row's status button
  if (b && b.isConnected && b.focus) b.focus();               // a dialog opened from here (Lost) hands the focus back to the button when it closes
  updQSt(id, st);
}
function qStRefocus() {
  if (_qStFocusId === null || typeof document === 'undefined') return;
  var id = _qStFocusId; _qStFocusId = null;
  Array.prototype.forEach.call(document.querySelectorAll('button.st-btn'), function (b) { if (String(b.dataset.id) === String(id) && b.focus) b.focus(); });
}
function _qRedraw() { if (PAGE === 'quotes' || PAGE === 'dash') go(PAGE); }
/* a toast with an Undo button (the real toast of shell.js); without it the plain toast */
function _toastUndo(msg, undoFn, ms) {
  if (undoFn && typeof toastEMS === 'function') toastEMS(msg, 'success', ms || 7000, [{ label: 'Undo', fn: undoFn }]); else toast(msg, ms || 3000);
}
/* the Share dialog says after a share that the quote is Sent now (the help line under the buttons) */
function _shareDialogNote(q) {
  var n = document.getElementById('share-sent-note');
  if (n) n.textContent = ' ' + q.qno + ' is marked as Sent.';
}
/* Lost asks for an optional short reason; after = what the caller does when it is saved (the quote view re-opens) */
function _qLostAsk(id, after) {
  var q = _byId(DB.quotes, id); if (!q) return;
  openDlg('Mark ' + q.qno + ' as lost',
    '<label class="form-label" for="lost-reason">Reason (optional)</label><input id="lost-reason" type="text" maxlength="120" placeholder="Reason, e.g. price too high" autocomplete="off">',
    function () {
      var r = String((document.getElementById('lost-reason') || {}).value || '').trim().slice(0, 120);
      closeMo(); updQSt(id, 'lost', { reason: r, noAsk: true, poOk: true });
      if (typeof after === 'function') after();
    }, { width: '440px', tall: false, ok: 'Mark as lost' });
  setTimeout(function () { var el = document.getElementById('lost-reason'); if (el && el.focus) el.focus(); }, 60);
}
/* the Share dialog: a share that is really made (WhatsApp, Email or Copy) marks a Draft as Sent, once, with Undo. Sent, Won and Lost are never changed by it. */
var _shareQid = null;
function _qShareSent() {
  var q = _shareQid != null ? _byId(DB.quotes, _shareQid) : null;
  if (!q || q.status !== 'draft') return;
  var admin = _canSalesAdmin(), own = _serverMode() && SalesUtils.canEditQuote(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q);
  if (!admin && !own) return;                                   // a role that may not change the status shares without changing it
  if (_serverMode()) {
    SrvSales.statusCall(q.id, 'sent').then(function () {
      _updateCounts(); if (SrvSales.touch) SrvSales.touch();
      _shareDialogNote(q);
      _toastUndo(q.qno + ' marked as Sent' + (admin ? '' : '. Only a manager or administrator can change it now.'), admin ? function () {
        SrvSales.statusCall(q.id, 'draft').then(function () { _updateCounts(); _qRedraw(); toast(q.qno + ' is back to Draft'); }, function (e) { toast('Not changed: ' + (Store.messageFor ? Store.messageFor(e) : 'the server did not accept it'), 'warning'); });
      } : null, 5000);
      _qRedraw();
    }, function (e) { toast('Not marked as Sent: ' + (Store.messageFor ? Store.messageFor(e) : 'the server did not accept it'), 'warning'); });
    return;
  }
  var snap = _saveFields(q, _Q_ST_FIELDS), act = (DB.activity || []).slice();
  _qStApply(q, 'sent'); persistDB(); _updateCounts();
  _shareDialogNote(q);
  _toastUndo(q.qno + ' marked as Sent', function () { _restoreFields(q, snap); DB.activity = act; persistDB(); _updateCounts(); _qRedraw(); toast(q.qno + ' is back to Draft'); }, 5000);
  _qRedraw();
}
/* the one path of a status change from the screen (the status menu, the Stage list of the quote view). o = {reason, noAsk} */
function updQSt(id, st, o) {
  o = o || {};
  if (!_needSalesAdmin()) { go('quotes'); return; }
  var q = _byId(DB.quotes, id); if (!q) return;
  st = SalesUtils.normStatus(st);
  var why = _qStRefuse(q, st);
  if (why) {
    toast(why === 'it is void' ? 'Not changed: ' + q.qno + ' is void.' : 'Use Void quote for that change', 'warning'); go('quotes'); return;
  }
  var oldSt = q.status;
  if (oldSt === st) return;
  var _po = (oldSt === 'won' && st !== 'won' && !o.poOk) ? (DB.purchases || []).filter(function (p) { return _eqId(p.qid, q.id) && !p.void; }) : [];
  if (_po.length) {                                           // a Won quote with a product order: the order stays, say so before the change
    askConfirm(q.qno + ' is Won and has ' + (_po.length > 1 ? _po.length + ' product orders' : 'a product order') + '. Changing it to ' + stLabel(st) + ' does not cancel ' + (_po.length > 1 ? 'them' : 'it') + '; ' + (_po.length > 1 ? 'they stay' : 'it stays') + ' in Product Orders until you void ' + (_po.length > 1 ? 'them' : 'it') + ' there. Change the status anyway?',
      { title: 'Change status', okLabel: 'Change to ' + stLabel(st) }, function () { o.poOk = true; updQSt(id, st, o); }, function () { _qRedraw(); });
    return;
  }
  if (st === 'lost' && !o.noAsk) { _qLostAsk(id); return; }
  if (_serverMode()) { SrvSales.setStatus(id, st, o.reason); return; }
  var _snapS = _saveFields(q, _Q_ST_FIELDS), _actS = (DB.activity || []).slice();
  _qStApply(q, st, o.reason);
  _qStToast(q, st, function () { _restoreFields(q, _snapS); DB.activity = _actS; persistDB(); _updateCounts(); _qRedraw(); toast(q.qno + ' is back to ' + stLabel(oldSt) + '.'); });
  persistDB();
  _updateCounts();
  go(PAGE === 'dash' ? 'dash' : 'quotes');
}
/* the message after a status change: what happened, Undo, and after Won the button for the next step (the product order) */
function _qStToast(q, st, undoFn) {
  var msg = st === 'won' ? q.qno + ' marked won. The next step is the product order.' : st === 'lost' ? q.qno + ' marked lost.' : q.qno + ' is now ' + stLabel(st) + '.';
  var btns = [];
  if (st === 'won' && typeof genPur === 'function' && _canSalesAdmin()) btns.push({ label: 'Make product order', fn: function () { genPur(q.id); } });
  if (undoFn) btns.push({ label: 'Undo', fn: undoFn });
  if (btns.length && typeof toastEMS === 'function') toastEMS(msg, st === 'won' ? 'success' : 'info', 8000, btns); else toast(msg, 3000);
}

/* ── Void instead of delete (D-DEL) ───────────────────────────────── */
// Small reusable "reason" dialog (void quote / product order)
function _moFooter(html) {
  var mf = document.getElementById('mo-f');
  if (mf) { mf.innerHTML = html; mf.setAttribute('data-custom', '1'); }
}
function _reasonClear(el) {
  if (!el || !el.value || !String(el.value).trim()) return;
  el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
  var er = document.getElementById('reason-err'); if (er && er.parentNode) er.parentNode.removeChild(er);
}
function _reasonDialog(o) {
  openMo(o.title,
    '<div class="dlg-text mb3">'+Safe.raw(o.intro)+'</div>'+   /* markup built by the callers: every name inside went through esc() */
    '<label class="form-label" for="reason-txt">'+esc(o.label||'Reason (required)')+'</label>'+
    '<textarea id="reason-txt" rows="3" maxlength="300" placeholder="'+esc(o.ph||'Why is this being voided?')+'" oninput="_reasonClear(this)"></textarea>',   /* typing takes the red message away */
    function() {
      var rt = document.getElementById('reason-txt'), r = String((rt||{}).value || '').trim();
      if (!r) {                       /* the reason is said under the box, where the cursor goes */
        if (rt) {
          rt.setAttribute('aria-invalid', 'true'); rt.setAttribute('aria-describedby', 'reason-err');
          if (!document.getElementById('reason-err') && rt.parentNode) { var re = document.createElement('div'); re.className = 'field-err'; re.id = 'reason-err'; re.setAttribute('role', 'alert'); re.textContent = 'Please enter a reason.'; rt.parentNode.appendChild(re); }
          if (rt.focus) rt.focus();
        } else toast('Please enter a reason', 'warning');
        return;
      }
      closeMo();
      o.onOk(r);
    });
  _moFooter('<button class="btn btn-secondary" onclick="'+Safe.raw(o.cancelAction||'closeMo()')+'">Cancel</button>'+Safe.raw(o.extra||'')+'<button class="btn btn-primary" onclick="moOk()">'+esc(o.okLabel||'Void')+'</button>');
}
function _infoDialog(title, html) {
  openMo(title, '<div class="dlg-text">'+html+'</div>', null);
  _moFooter('<button class="btn btn-primary" onclick="closeMo()">Close</button>');
}
/* print and share put the company's address, phone, GSTIN and bank on the paper: a manager sees one line when they are missing (role user sees nothing) */
function _profileGapLine() {
  if (!_canSalesAdmin()) return '';
  var miss = [['address', CO.address], ['phone', CO.phone], ['GSTIN', CO.gstin], ['bank details', CO.bank || CO.bankName]].filter(function (f) { return !String(f[1] || '').trim(); }).map(function (f) { return f[0]; });
  if (!miss.length) return '';
  return '<div class="alert alert-warning tx-sm mb3" role="status">Company profile is incomplete (' + esc(miss.join(', ')) + ' missing), so it will not be on the paper. ' +
    (_userCan('edit_profile') ? '<button type="button" class="link-btn" onclick="closeMo();go(\'profile\')">Open Company Profile</button>' : 'Ask an administrator to complete it.') + '</div>';
}
/* a quote with goods received cannot be voided: say which order, what to do, and take the user there (msg = the server's own sentence when the count is not known here) */
function _voidBlockedDialog(q, received, po, msg) {
  var poNo = po && po.no ? ' <b>' + esc(po.no) + '</b>' : '';
  openMo('Cannot void ' + q.qno,
    '<div class="dlg-text">' + (received ? 'The product order' + poNo + ' for <b>' + esc(q.qno) + '</b> already has <b>' + Safe.num(received, 0) + '</b> unit' + (received === 1 ? '' : 's') + ' received.' : (msg ? esc(msg) : 'The product order' + poNo + ' for <b>' + esc(q.qno) + '</b> already has goods received.')) + ' ' +
    'Goods that were received cannot be voided with the quote. If they were entered by mistake, set the received quantities back to 0 on Product Orders first, then void the quote.</div>', null);
  _moFooter('<button type="button" class="btn btn-secondary" onclick="closeMo()">Close</button><button type="button" class="btn btn-primary" data-id="' + esc(q.id) + '" onclick="viewQuotePurchase(this.dataset.id)">Open Product Orders</button>');
}
function voidQuote(id) {
  var _q0 = _byId(DB.quotes, id);
  /* server mode: a user may void its OWN draft (database: set_quote_status, with a reason, refused when a product order exists) */
  if (!(_serverMode() && _q0 && !_canSalesAdmin() && _canDeleteDraft(_q0)) && !_needSalesAdmin()) return;
  var q = _byId(DB.quotes, id);
  if (!q || q.status === 'void') return;
  var chk = _serverMode() ? SrvSales.voidPlan(q) : SalesUtils.quoteVoidCheck(q, DB.purchases);      // rules are in js/sales-utils.js (tested); server mode: the database decides (409 with the reason)
  if (!chk.ok && chk.reason === 'received') { _voidBlockedDialog(q, chk.received, chk.purchase); return; }
  if (!chk.ok) return;
  var purs = chk.purchases;
  var canDelete = q.status === 'draft' && !purs.length && !_serverMode();    // server mode: drafts are voided, never deleted
  var intro = 'Void quote <b>' + esc(q.qno) + '</b> (' + esc(q.customer || 'no customer') + ', ₹' + fmt(SalesUtils.quotePayable(q)) + ')?<br>' +
    'It stays in the list marked <i>void</i>, and the number is never reused.' +
    (purs.length ? '<br>' + purs.length + ' product order' + (purs.length>1?'s':'') + ' will be voided too.' : '') +
    (_isAdmin() ? '' : '<br><span class="tx-m">Only an administrator can restore it.</span>');
  _reasonDialog({
    title: _canSalesAdmin() ? 'Void quote' : 'Void my draft', intro: intro, okLabel: _canSalesAdmin() ? 'Void quote' : 'Void my draft',
    extra: canDelete ? '<button class="btn btn-secondary btn-text-danger" data-id="'+esc(q.id)+'" onclick="hardDeleteDraft(this.dataset.id)" title="Draft with no product order: remove it completely">Delete permanently</button>' : '',
    onOk: function(reason) { _doVoidQuote(q, reason); }
  });
}
function _doVoidQuote(q, reason) {
  if (_serverMode()) { SrvSales.voidQuote(q, reason); return; }
  q.prevStatus = q.status;        // Restore puts the quote back to this status
  q.status = 'void'; q.voidReason = reason; q.voidedAt = _nowIso(); q.voidedBy = _userName(); q.updatedAt = _nowIso();
  // records voided together with the quote carry voidedWithQuote, so Restore brings back exactly those
  (DB.purchases||[]).forEach(function(p){ if (_eqId(p.qid, q.id) && !p.void) { p.void = true; p.voidReason = 'Quote ' + q.qno + ' voided: ' + reason; p.voidedAt = _nowIso(); p.voidedWithQuote = q.id; } });
  _updateCounts();
  log('Voided quote ' + q.qno + ' — ' + reason);
  persistDB();
  _qVoidToast(q);
  go('quotes');
}
/* after a void: say where the quote went; an administrator gets Undo (the quote and the orders voided with it come back) */
function _qVoidToast(q) {
  var admin = _isAdmin(), msg = q.qno + ' voided. It stays in the list as void.' + (admin ? '' : ' Only an administrator can restore it.');
  if (typeof toastEMS === 'function') {
    var btns = [{ label: 'Show void', fn: function () { qShowVoid = true; qPage = 0; go('quotes'); } }];
    if (admin) btns.push({ label: 'Undo', fn: function () {
      if (_serverMode()) { SrvSales.restoreQuote(q); return; }
      var plan = SalesUtils.restoreQuotePlan(q, DB.purchases); if (plan.ok) _doRestoreQuote(q, plan);
    } });
    toastEMS(msg, 'info', 8000, btns);
  } else toast(msg, 5000);
}
function _isAdmin() { return typeof _userCan === 'function' && _userCan('manage_users'); }
function _clearVoid(rec) { SalesUtils.clearVoid(rec); }
// Restore a voided quote (admin only): back to the status it had, number kept, with the product orders voided with it.
function restoreQuote(id) {
  if (!_isAdmin()) { toast('Only an administrator can restore a voided quote', 'warning'); return; }
  var q = _byId(DB.quotes, id); if (!q) return;
  if (_serverMode()) { askConfirm('Restore ' + q.qno + '? It goes back to the status it had (Draft, Sent or Won), with its product orders that were voided with it.', {title:'Restore quote', okLabel:'Restore quote'}, function(){ SrvSales.restoreQuote(q); }); return; }
  var plan = SalesUtils.restoreQuotePlan(q, DB.purchases);
  if (!plan.ok) { toast(plan.error, 'warning'); return; }
  var also = (plan.purchases.length ? ' ' + plan.purchases.length + ' product order' + (plan.purchases.length > 1 ? 's' : '') + ' come back too.' : '');
  askConfirm('Restore ' + q.qno + '? It goes back to ' + stLabel(plan.status) + '.' + also, {title:'Restore quote', okLabel:'Restore quote'}, function(){ _doRestoreQuote(q, plan); });
}
function _doRestoreQuote(q, plan) {
  var was = q.voidReason;
  q.status = plan.status; delete q.prevStatus; delete q.voidReason; delete q.voidedAt; delete q.voidedBy;
  q.restoredAt = _nowIso(); q.restoredBy = _userName(); q.updatedAt = _nowIso();
  plan.purchases.forEach(function(p){ _clearVoid(p); p.updatedAt = _nowIso(); });
  log('Restored quote ' + q.qno + ' as ' + plan.status + (was ? ' (was void: ' + was + ')' : ''));
  _updateCounts(); persistDB();
  toast(q.qno + ' restored (' + plan.status + ')', 3000);
  closeMo();                                   // a read-only quote view may still be open on the old (void) state
  go('quotes');
}
// Only a DRAFT with no product order can be removed completely.
/* role user, server mode: send ONE'S OWN draft (the database checks it again: own quote, draft only) */
function sendMyDraft(id) {
  var q = _byId(DB.quotes, id);
  if (!_serverMode() || !q || q.status !== 'draft' || _canSalesAdmin()) return;
  if (!SalesUtils.canEditQuote(CURRENT_USER ? CURRENT_USER.role : 'user', CURRENT_USER ? CURRENT_USER.id : null, q)) { toast('You can send only quotes you created', 'warning'); return; }
  askConfirm('Mark ' + q.qno + ' as sent? After this only a manager or an administrator can change the quote.', {title:'Send quote', okLabel:'Send quote'}, function() { SrvSales.setStatus(id, 'sent'); });
}
function hardDeleteDraft(id) {
  if (_serverMode()) { voidQuote(id); return; }          // server mode: a draft is voided with a reason (numbers stay gapless), never deleted
  var q = _byId(DB.quotes, id);
  if (!q) return;
  if (!_canSalesAdmin() && !_canDeleteDraft(q)) { toast('You can delete only draft quotes you created', 'warning'); return; }
  if (q.status !== 'draft' || (DB.purchases||[]).some(function(p){ return _eqId(p.qid, q.id); })) {
    toast('Only a draft quote without a product order can be deleted', 'warning'); return;
  }
  askConfirm('Delete draft ' + q.qno + ' permanently? This cannot be undone.\nThe number ' + q.qno + ' will not be used again.', {title:'Delete draft', okLabel:'Delete draft', danger:true}, function(){ _doHardDeleteDraft(q); });
}
function _doHardDeleteDraft(q) {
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
  const q = _byId(DB.quotes, qid); if(!q) { toast('That quote is not in the list any more. Reload the page and try again.', 'warning'); return; }
  if (q.status === 'void') { toast('This quote is void, so no product order can be made from it', 'warning'); return; }
  var _hasLive = (DB.purchases || []).some(function (p) { return _eqId(p.qid, q.id) && !p.void; });
  if (_hasLive) { viewQuotePurchase(q.id); return; }        // the order exists: open it (Product Orders, searched for this quote), no question about the status, no toast
  if(q.status==='draft'||q.status==='lost'){
    var why = q.status==='draft' ? 'is still a Draft' : 'is marked Lost';
    askConfirm(q.qno+' '+why+'. A product order is normally made from a Won quote.\nMake the product order anyway?', {title:'Make product order', okLabel:'Make product order'}, function(){ _genPurGo(q); });
    return;
  }
  _genPurGo(q);
}
function _genPurGo(q) {
  var qid = q.id;
  if (DB.purchases && DB.purchases.find(function(p){return _eqId(p.qid, qid) && !p.void;})) { toast('Product order exists for '+q.qno); viewQuotePurchase(qid); return; }
  if (_serverMode()) { SrvSales.createPO(q); return; }
  /* Quantity to buy = item qty x BOM qty (x5 boxes needs 5x the parts). Cost rate comes from the quote's
     frozen snapshot (cr override or frozen rate), not today's price matrix. Same product+brand+rate lines merge. */
  var boms = (q.boms && q.boms.length) ? q.boms : [{qty:1, items:(q.items||[])}];
  var consolidated = {};
  var order = [];
  boms.forEach(function(bom){
    var bq = Math.max(1, Math.round(+bom.qty) || 1);
    (bom.items||[]).forEach(function(it){
      var rate = effRate(it);
      var key = it.pid + '~~' + it.bid + '~~' + rate + '~~' + (it.variant || '');
      var add = round2((+it.qty || 0) * bq);
      if (consolidated[key]) consolidated[key].qty = round2(consolidated[key].qty + add);
      else {
        var p = gPr(it.pid), b = gB(it.bid);
        consolidated[key] = { id: uid(), pid: it.pid, bid: it.bid, qty: add, pRate: rate, rcvd: 0, note: '',
          n: p ? p.n : String(it.pid), tech: StoreUtils.lineSpec(p, it.variant), make: b ? b.n : '' };
        order.push(key);
      }
    });
  });
  const items = order.map(function(k){ return consolidated[k]; });
  DB.purchases.unshift({ id:uid(), qid:q.id, qno:q.qno, customer:q.customer,
    title:q.title, date:today(), status:'pending', items, createdAt:_nowIso() });
  _updateCounts();
  log('Product order: ' + q.qno + ' — ' + q.customer);
  toast('Product order created'); persistDB();
  purSearch = ''; purFilter = 'all'; purShowVoid = false;      // an old search must not hide the order that was just made
  go('purchase');
}

// pending / partial / complete from the RECEIVED QUANTITY against the ordered quantity (a half-received line is partial, QA 2, Q2-L1)
function _purStatus(pur) { return SalesUtils.purchaseProgress(pur).status; }
/* Small status badges next to a product order's own badge. "Quote changed": the quote was saved with different items after this list was made. */
function poBadges(po) {
  return (po && po.quoteChanged && !po.void)
    ? '<span class="badge badge-warning" title="The quote was changed after this product order was made. Check the quantities; void this list and generate a new one if needed.">Quote changed</span>'
    : '';
}
// item / brand names for a purchase line (the list copies ids; names come from the masters)
function _purItemName(it) { var p = gPr(it.pid); return (p && p.n) || it.n || it.pid || '—'; }
function _purItemBrand(it) { var b = gB(it.bid); return (b && b.n) || it.make || it.bid || '—'; }
function _purItemSpec(it) { var p = gPr(it.pid); return it.tech ? StoreUtils.lineSpec(p, '', it.tech) : StoreUtils.lineSpec(p, ''); }

/* the project of a product order: read from its quote (the order itself carries only the quote title); a default title is no project */
function _purProject(pur) {
  var q = pur && pur.qid != null ? _byId(DB.quotes, pur.qid) : null, p = String((q && q.project) || '').trim();
  if (p) return p;
  var t = String((pur && pur.title) || '').trim();
  return /^New (Estimate|Quote)$/.test(t) ? '' : t;
}
/* a received quantity may move an order out of the stage list that is open: keep it there until the person changes the stage or the search */
function _purKeepSet(pur) {
  if (!pur || purFilter === 'all') return;
  var s = String(purSearch || '').trim();
  if (!purKeep || purKeep.f !== purFilter || purKeep.s !== s) purKeep = { f: purFilter, s: s, ids: {} };
  purKeep.ids[pur.id] = 1;
}
function rPurchase() {
  var viewCost = _canViewCost(), canAdmin = _canSalesAdmin();
  var _ps  = String(purSearch || '').trim();
  var _pf  = purFilter || 'all';
  var voidCount = DB.purchases.filter(function(p){return p.void;}).length;

  if (!DB.purchases.length && _loadFailed()) return _loadFailed();
  if (!DB.purchases.length) return '<div class="o_view_nocontent o_view_nocontent_card">'+
    '<div class="o_view_nocontent_title">No product orders yet</div>'+
    '<div class="o_nocontent_help">A product order is made from a Won quote: mark the quote Won, then choose Make product order.</div>'+
    '<button class="btn btn-secondary mt3" onclick="go(\'quotes\')">Go to Quotes</button></div>';


  var _keep = purKeep && purKeep.f === _pf && purKeep.s === _ps ? purKeep.ids : null;
  if (!_keep) purKeep = null;      // the stage or the search was changed by hand: the kept orders go back to the normal rule
  var list = DB.purchases.filter(function(pur){
    if (pur.void && !purShowVoid) return false;
    if (_pf!=='all' && _purStatus(pur)!==_pf && !(_keep && _keep[pur.id])) return false;
    if (_ps) {
      var hay = (pur.qno||'')+' '+(pur.no||'')+' '+(pur.customer||'')+' '+(pur.title||'')+' '+_purProject(pur);
      (pur.items||[]).forEach(function(i){hay+=' '+_purItemName(i)+' '+_purItemBrand(i);});
      if (!hay.toLowerCase().includes(_ps.toLowerCase())) return false;
    }
    return true;
  }).sort(function(a,b){
    var c;
    if (purSort==='customer') { var x=String(a.customer||'').toLowerCase(), y=String(b.customer||'').toLowerCase(); c=x<y?-1:x>y?1:0; }
    else if (purSort==='total') c = _purTot(a)-_purTot(b);
    else { var da=String(a.date||'')+'|'+String(a.createdAt||''), db=String(b.date||'')+'|'+String(b.createdAt||''); c=da<db?-1:da>db?1:0; }
    return purSortDir*c;
  });

  var pool = DB.purchases.filter(function(p){ return purShowVoid || !p.void; });
  var stageSel = '<select class="lh-stage" aria-label="Status" onchange="purFilter=this.value;go(\'purchase\')">' + [['all','All'],['pending','Pending'],['partial','Partial'],['complete','Complete']].map(function(o){
    var n = o[0]==='all' ? pool.length : pool.filter(function(p){ return _purStatus(p)===o[0]; }).length;
    return '<option value="'+Safe.attr(o[0])+'"'+(_pf===o[0]?' selected':'')+'>Status: '+esc(o[1])+' ('+n+')</option>';
  }).join('') + '</select>';
  var sortSel = '<label class="lh-f">Sort by<select aria-label="Sort product orders" onchange="var v=this.value.split(\':\');purSort=v[0];purSortDir=+v[1];go(\'purchase\')">' + [['date',-1,'Newest first'],['customer',1,'Customer A to Z'],['total',-1,'Total (high to low)']].map(function(o){
    return '<option value="'+Safe.attr(o[0]+':'+o[1])+'"'+(purSort===o[0]?' selected':'')+'>'+esc(o[2])+'</option>';
  }).join('') + '</select></label>';
  var toolbar = lhTools(
    '<input id="pur-osb" class="lh-search" type="search" placeholder="Search product orders…" aria-label="Search product orders" value="'+esc(_ps)+'" '+
      'oninput="purSearch=this.value;_osbDefer(this,function(){go(\'purchase\')})" onkeydown="if(event.key===\'Escape\'){purSearch=\'\';this.value=\'\';go(\'purchase\');}" autocomplete="off" spellcheck="false">'+
    lhFilter(purShowVoid?1:0, '<label class="lh-chk"><input type="checkbox" class="form-check-input"'+(purShowVoid?' checked':'')+' onchange="purShowVoid=this.checked;go(\'purchase\')"> Show void ('+voidCount+')</label>' + sortSel, "purShowVoid=false;purFilter='all';go('purchase')") +
    stageSel);

  var rows = list.map(function(pur){
    var items = pur.items || [], f = _purFacts(pur);
    var pid = esc(pur.id);
    var itLbl = 'Items (' + items.length + ') of ' + pur.qno;
    return '<tr class="pur-row pur-hdr-tg'+(pur.void?' row-void':'')+'" data-id="'+pid+'">'+
      '<td class="pur-td-q"><button type="button" class="link-btn mono fw6" data-id="'+esc(pur.qid)+'" onclick="openQuoteView(this.dataset.id)" aria-label="Open quote '+esc(pur.qno)+'">'+esc(pur.qno)+'</button>'+(pur.no?'<div class="mono tx-xs tx-m">'+esc(pur.no)+'</div>':'')+'</td>'+
      '<td class="pur-td-cust"><span class="fw6">'+esc(pur.customer||'—')+'</span>'+(f.ref?'<div class="pur-card-meta">'+esc(f.ref)+'</div>':'')+'</td>'+
      '<td class="pur-td-date">'+esc(fmtDate(pur.date)||'—')+'</td>'+
      '<td>'+f.status+Safe.raw(poBadges(pur))+(pur.void&&pur.voidReason?'<div class="pur-card-meta">'+esc(pur.voidReason)+'</div>':'')+'</td>'+
      '<td class="pur-td-rcvd">'+f.received+'<div class="progress pur-prog-bar"><div class="progress-bar '+(f.pct===100?'bg-success':'')+'" style="width:'+f.pct+'%"></div></div></td>'+
      (viewCost?'<td class="td-num pur-td-amt">'+f.total+(f.noPrice?'<div class="pur-card-meta">'+f.noPrice+(f.noPrice===1?' item has':' items have')+' no price</div>':'')+'</td>':'')+
      '<td class="pur-td-act"><div class="act-btns">'+
        '<button type="button" class="btn btn-secondary pur-tg" data-id="'+pid+'" aria-haspopup="dialog" title="'+esc(itLbl)+'" aria-label="'+esc(itLbl)+'" onclick="purOpenItems(this.dataset.id)">'+svgIcon('list')+'<span class="ib-txt">'+items.length+'</span></button>'+
        (canAdmin&&pur.quoteChanged&&!pur.void?'<button class="btn btn-secondary" data-id="'+pid+'" onclick="markPoReviewed(this.dataset.id)" title="I checked the quantities after the quote changed" aria-label="'+esc('Mark as reviewed, '+pur.qno)+'">Mark as reviewed</button>':'')+
        (canAdmin&&!pur.void&&items.some(function(it){ return !((+it.rcvd||0)>=(+it.qty||0)); })?'<button type="button" class="btn btn-secondary" data-id="'+pid+'" onclick="receiveAllOrder(this.dataset.id)" title="'+esc('Receive all lines of '+pur.qno)+'" aria-label="'+esc('Receive all lines of '+pur.qno)+'">'+svgIcon('check')+'</button>':'')+
        (viewCost?actIcon('print','Print PO for '+pur.qno,'printPO(this.dataset.id)',pur.id):'')+
        (canAdmin&&!pur.void?iconBtn('void','Void product order '+(pur.qno||''),'voidPurchase',pur.id,'icn-btn text-danger'):'')+
      '</div></td>'+
    '</tr>';
  }).join('');
  var cards = list.length ? '<div class="o_card o_card_flush mb3 pur-card pur-list"><div class="tbl-scroll"><table class="o_list_table pur-tbl">'+
      '<thead><tr><th scope="col">Quote</th><th scope="col">Customer</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Received</th>'+(viewCost?'<th scope="col" class="td-num">Total</th>':'')+'<th scope="col"><span class="sr-only">Actions</span></th></tr></thead>'+
      '<tbody>'+rows+'</tbody></table></div></div>'
    : '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">No matching product orders</div><div class="o_nocontent_help">Nothing fits the search or status you chose.</div>'+
    '<button class="btn btn-secondary mt3" onclick="purSearch=\'\';purFilter=\'all\';purShowVoid=false;go(\'purchase\')">Clear filters</button></div>';

  if (purFromQuote && _ps !== purFromQuote) purFromQuote = '';      // the search was changed by hand: the note ends
  var fromNote = purFromQuote ? '<div class="tx-sm tx-m mb2 pur-from" role="status">Showing orders for '+esc(purFromQuote)+'. <button type="button" class="link-btn" onclick="purSearch=\'\';purShowVoid=false;purFromQuote=\'\';go(\'purchase\')">Show all orders</button></div>' : '';
  return '<div class="mod-wrap">'+toolbar+fromNote+cards+
    '<div class="lh-count">'+list.length+(list.length!==pool.length?' of '+pool.length:'')+(pool.length===1?' product order':' product orders')+(!purShowVoid&&voidCount?' ('+voidCount+' void hidden)':'')+'</div></div>';
}

function _purTot(pur) { return (pur.items||[]).reduce(function(s,i){return s+(+(i.qty)||0)*(+(i.pRate||i.rate)||0);},0); }
/* the words of one order that both its row and its items window show */
function _purFacts(pur) {
  var items = pur.items || [], prog = SalesUtils.purchaseProgress(pur), rcvd = Safe.num(prog.linesDone, 0);
  var pct = items.length ? Math.floor(rcvd * 100 / items.length) : prog.pct;      // by items, not by units: Nos and metres are not added together
  var stCls = pur.void?'badge-secondary':prog.status==='complete'?'badge-success':prog.status==='pending'?'badge-secondary':'badge-info';
  var stTxt = pur.void?'Void':prog.status==='complete'?'Complete':prog.status==='pending'?'Pending':'Partial ('+rcvd+' of '+items.length+')';
  return { pct: pct, ref: _purProject(pur),
    noPrice: items.filter(function(it){ return !(+(it.pRate||it.rate)||0); }).length,     // lines with no rate: their total is 0 and the order total is too low
    status: '<span class="badge '+stCls+'"'+(!pur.void&&prog.status==='partial'?' title="'+esc('Partial: '+rcvd+' of '+items.length+(items.length===1?' item':' items')+' fully received')+'"':'')+'>'+stTxt+'</span>',
    received: '<span title="Items fully received, out of the items on this order" class="'+(pct===100?'text-success':pct===0?'tx-m':'text-primary')+' fw6">'+rcvd+'/'+items.length+(items.length===1?' item':' items')+'</span>',
    total: '<span class="mono fw6 text-success">₹'+fmtm(_purTot(pur))+'</span>' };
}

/* the items window of one product order: the received, vendor and note boxes are here */
function _purDlgHtml(pur) {
  var viewCost = _canViewCost(), canAdmin = _canSalesAdmin();
  var items = pur.items || [], f = _purFacts(pur), pid = esc(pur.id);
  return '<div class="pur-card pur-dlg" data-id="'+pid+'">'+
    '<div class="pur-dlg-top"><span class="fw6">'+esc(pur.customer||'—')+'</span>'+(f.ref?'<span class="tx-m">'+esc(f.ref)+'</span>':'')+(pur.no?'<span class="mono tx-m">'+esc(pur.no)+'</span>':'')+
      '<span>'+esc(fmtDate(pur.date)||'—')+'</span>'+f.status+f.received+(viewCost?f.total:'')+'</div>'+
    '<div class="tbl-scroll pur-body" id="pur-b-'+pid+'">'+
      (canAdmin&&!pur.void?'<div class="tx-sm tx-m pur-hint" style="padding:8px 12px">Type the quantity in the Received box; it saves when you leave the box. Receive all marks a line, or the whole order, as fully received. Vendor and Note print on the product order.</div>':'')+
      '<table class="mod-table cards pur-items o_list_table">'+
        '<thead><tr><th scope="col">#</th><th scope="col">Item</th><th scope="col">Make / Brand</th><th scope="col" class="pur-th-sp">Spec</th><th scope="col" class="td-c">Qty</th>'+(viewCost?'<th scope="col" class="td-num">Rate</th><th scope="col" class="td-num">Total</th>':'')+'<th scope="col" class="td-c">Received</th></tr></thead>'+
        '<tbody>'+items.map(function(it,ii){
          var done = +(it.rcvd||0)>=(+(it.qty)||1);
          var rate = +(it.pRate||it.rate)||0;
          var unit = String(it.unit || unitOf(it.pid) || '');
          return '<tr class="cr'+(done?' row-done':'')+'">'+
            '<td class="td-c tx-m tx-xs cr-n">'+(ii+1)+'</td>'+
            '<td class="cr-it"><div class="fw6 pur-name">'+esc(_purItemName(it))+(_purItemSpec(it)?'<div class="tx-xs tx-m fw4 pur-sp-in">'+esc(_purItemSpec(it))+'</div>':'')+'</div>'+_purVendorNote(pur, it, ii, canAdmin)+'</td>'+
            '<td class="tx-sm cr-br">'+esc(_purItemBrand(it))+'</td>'+
            '<td class="tx-xs tx-m cr-sp">'+esc(_purItemSpec(it)||'—')+'</td>'+
            '<td class="td-c mono fw6 cr-qt">'+esc(it.qty)+(unit?' <span class="tx-xs tx-m fw4">'+esc(unit)+'</span>':'')+'</td>'+
            (viewCost?(rate?'<td class="td-num tx-sm cr-rt">₹'+fmtm(rate)+'</td>'+
            '<td class="td-num fw6 cr-tt">₹'+fmtm(round2((+(it.qty)||0)*rate))+'</td>'
              :'<td class="td-num tx-sm cr-rt"><span class="badge badge-warning" title="This item has no price, so its total is ₹0.00. Set its price in Product Manager.">No price</span></td>'+
            '<td class="td-num fw6 cr-tt tx-m">—</td>'):'')+
            '<td class="td-c cr-up">'+
              (pur.void?'<span class="tx-xs tx-m">—</span>':!canAdmin?'<span class="badge '+(done?'badge-success':'badge-secondary')+'" title="Only admin and manager can update received quantities">'+esc(String(it.rcvd||0))+'/'+esc(it.qty)+'</span>':
              '<span class="rcvd-wrap"><input type="number" class="rcvd-in" min="0" max="'+esc(it.qty)+'" value="'+esc(it.rcvd||0)+'" aria-label="'+esc('Received quantity, item '+(ii+1)+': '+_purItemName(it)+(_purItemBrand(it)&&_purItemBrand(it)!=='—'?', '+_purItemBrand(it):''))+'" data-id="'+pid+'" data-ii="'+ii+'" '+
              'onchange="setPurRcvd(this.dataset.id,+this.dataset.ii,this.value)"> <span class="tx-xs tx-m">of '+esc(it.qty)+(unit?' '+esc(unit):'')+'</span>'+
                (done?'':' <button type="button" class="btn btn-secondary rcvd-all" data-id="'+pid+'" data-ii="'+ii+'" onclick="receiveAllLine(this.dataset.id,+this.dataset.ii)" title="'+esc('Receive all '+it.qty+', item '+(ii+1)+': '+_purItemName(it))+'" aria-label="'+esc('Receive all '+it.qty+', item '+(ii+1)+': '+_purItemName(it))+'">'+svgIcon('check')+'</button>')+'</span>')+
            '</td>'+
          '</tr>';
        }).join('')+
        '</tbody>'+
      '</table></div></div>';
}

/* the open items window: which order, and the step of its quantity boxes (decimals only for measured units, QA 1, Q1-10) */
var purDlgId = null;
function _purSteps() {
  var boxes = document.querySelectorAll('input[data-ii]');
  Array.prototype.forEach.call(boxes || [], function (el) {
    var pur = _byId(DB.purchases, el.dataset && el.dataset.id), it = pur && pur.items && pur.items[+el.dataset.ii];
    if (it && !el.dataset.f) el.step = qtyStep(it.pid);
  });
  return boxes;
}
function purOpenItems(id) {
  var pur = _byId(DB.purchases, id);
  if (!pur) return;
  openDlg('Product order ' + pur.qno, _purDlgHtml(pur), null);
  setMoSize('lg');
  purDlgId = pur.id;
  _purSteps();
}
/* the list was drawn again (a quantity saved, the server answered): draw the open window again too, keeping the cursor and the scroll */
function _purDlgRefresh() {
  var b = document.getElementById('mo-b'), m = document.getElementById('mo');
  if (purDlgId == null || !b || !m || !m.classList || !m.classList.contains('on') || !b.querySelector || !b.querySelector('.pur-dlg')) return;
  var pur = _byId(DB.purchases, purDlgId);
  if (!pur) return;
  var ae = document.activeElement, k = ae && ae.dataset && ae.dataset.ii != null && b.contains(ae) ? { ii: ae.dataset.ii, f: ae.dataset.f || '', tag: ae.tagName } : null;
  var top = b.scrollTop;
  b.innerHTML = Safe.raw(_purDlgHtml(pur));
  b.scrollTop = top;
  if (k) {
    var el = Array.prototype.filter.call(b.querySelectorAll(k.tag.toLowerCase() + '[data-ii="' + (+k.ii) + '"]'), function (x) { return (x.dataset.f || '') === k.f; })[0];
    if (el) el.focus();
  }
}
/* a click on the empty part of a row does the same as its Items button (keyboard users use the button; the row itself is not a control) */
function purHdrClick(e) {
  var t = e && e.target, h = t && t.closest ? t.closest('.pur-hdr-tg') : null;
  if (!h || t.closest('button, a, input, select, label')) return;
  purOpenItems(h.getAttribute('data-id'));
}
try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', purHdrClick); } catch (e) { /* ignore */ }

/* "Quote changed" flag: admin / manager confirm they checked the list against the changed quote (Fix-A follow-up, CEO decision). */
function markPoReviewed(id) {
  if (!_needSalesAdmin()) return;
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void || !pur.quoteChanged) return;
  if (_serverMode()) { SrvSales.reviewed(pur); return; }
  delete pur.quoteChanged; delete pur.quoteChangedAt;
  pur.reviewedAt = _nowIso(); pur.reviewedBy = _userName();
  pur.updatedAt = _nowIso();
  log('Product order ' + pur.qno + ': quote change reviewed');
  persistDB();
  toast('Marked as reviewed', 2000);
  go('purchase');
}
var _rcvdGo = null;      // {id, ii}: the received box that gets the cursor once the product orders are drawn again
/* a received box was changed: if the cursor already moved to another received box (Tab) it stays there, if it is still in this one (Enter) it goes on to the next box of the list */
function _rcvdKeepFocus(id, ii) {
  var ae = typeof document !== 'undefined' ? document.activeElement : null;
  if (!ae || !ae.classList || !ae.classList.contains('rcvd-in') || !ae.dataset) { _rcvdGo = null; return; }
  var same = String(ae.dataset.id) === String(id) && +ae.dataset.ii === +ii;
  _rcvdGo = { id: ae.dataset.id, ii: same ? +ii + 1 : +ae.dataset.ii };
}
function setPurRcvd(id, ii, val) {
  _rcvdKeepFocus(id, ii);
  if (!_needSalesAdmin()) { go('purchase'); return; }
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void || !pur.items[ii]) return;
  var it = pur.items[ii];
  /* decimals for measured units (m, kg ...), whole numbers otherwise; more than ordered is refused, not trimmed (QA 1, Q1-10) */
  var who = pur.qno + ', ' + _purItemName(it) + ': ';
  var n = String(val == null ? '' : val).trim() === '' ? 0 : parseFloat(val);          // an emptied box means nothing received yet
  if (!isFinite(n) || n < 0) { toast(who + 'type a received quantity of 0 or more. Nothing was recorded.', 5000, 'warning'); go('purchase'); return; }
  var ordered = +it.qty || 0;
  var shown = n >= 1e9 ? 'a very large number' : (n % 1 ? String(round2(n)) : fmt(n));
  if (!qtyIsDecimal(it.pid) && n !== Math.round(n)) {            // pieces are counted whole: say so instead of rounding the number up or down
    toast(who + shown + ' is not a whole number, and this item is counted in whole ' + (String(it.unit || unitOf(it.pid) || 'units').toLowerCase()) + '. Type a whole number. Nothing was recorded.', 6000, 'warning'); go('purchase'); return;
  }
  n = qtyIsDecimal(it.pid) ? round2(n) : n;
  if (n > ordered) { toast(who + 'you typed ' + shown + ', which is more than the ' + (ordered % 1 ? fmtm(ordered) : fmt(ordered)) + ' ordered. Nothing was recorded.', 5000, 'warning'); go('purchase'); return; }
  _purKeepSet(pur);      // under a stage list the order stays visible even when this quantity moves it to another stage
  if (_serverMode()) { SrvSales.setReceived(pur, ii, n); return; }      // one toast: "Saved: ..." when the server has answered
  it.rcvd = n;
  pur.updatedAt = _nowIso();
  if (persistDB() !== false) toast('Saved: ' + _purItemName(it) + ', ' + n + ' of ' + ordered + ' received', 2200);
  go('purchase');
}
/* A-B03: Vendor and Note of one order line. Admin / manager get two boxes (saved when the box is left); a void order or another role sees plain words. Both print on the product order. */
function _purVendorNote(pur, it, ii, canAdmin) {
  var v = String(it.vendor || ''), n = String(it.poNote || it.note || ''), nm = _purItemName(it);
  if (pur.void || !canAdmin) return (v || n) ? '<div class="tx-xs tx-m pur-vn-txt">' + esc([v ? 'Vendor: ' + v : '', n].filter(Boolean).join(' \u00b7 ')) + '</div>' : '';
  var box = function (f, val, ph, max) {
    return '<input type="text" class="pur-vn-in" maxlength="' + max + '" value="' + esc(val) + '" placeholder="' + ph + '" aria-label="' + esc(ph + ', item ' + (ii + 1) + ': ' + nm) + '" data-id="' + esc(pur.id) + '" data-ii="' + ii + '" data-f="' + f + '" ' +
      'onchange="setPurItemText(this.dataset.id,+this.dataset.ii,this.dataset.f,this.value)" autocomplete="off">';
  };
  return '<div class="pur-vn">' + box('vendor', v, 'Vendor', 160) + box('poNote', n, 'Note', 300) + '</div>';
}
/* a Vendor or Note box was left: nothing is redrawn (the cursor stays where the person put it); an unchanged box saves nothing */
function setPurItemText(id, ii, f, val) {
  if (!_needSalesAdmin()) { go('purchase'); return; }
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void || !pur.items[ii]) return;
  var it = pur.items[ii];
  f = f === 'vendor' ? 'vendor' : 'poNote';
  var label = f === 'vendor' ? 'Vendor' : 'Note', max = f === 'vendor' ? 160 : 300;
  var v = String(val == null ? '' : val).replace(/\s+/g, ' ').trim();
  var old = String(f === 'vendor' ? (it.vendor || '') : (it.poNote || it.note || ''));
  if (v === old) return;
  if (v.length > max) { toast(label + ' can be up to ' + max + ' characters (you typed ' + v.length + '). Nothing was recorded.', 5000, 'warning'); go('purchase'); return; }
  if (_serverMode()) { SrvSales.setItemText(pur, ii, f, v); return; }
  it[f] = v; if (f === 'poNote' && it.note) it.note = '';
  pur.updatedAt = _nowIso();
  if (persistDB() !== false) toast('Saved: ' + label + ' of ' + _purItemName(it), 2200);
}
/* A-B04: Receive all. One line: Received = the ordered quantity. The whole order: one confirm, then every open line. */
function receiveAllLine(id, ii) {
  if (!_needSalesAdmin()) return;
  var pur = _byId(DB.purchases, id), it = pur && pur.items[ii];
  if (!pur || pur.void || !it) return;
  setPurRcvd(id, ii, String(+it.qty || 0));
}
function receiveAllOrder(id) {
  if (!_needSalesAdmin()) return;
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void) return;
  var open = [];
  (pur.items || []).forEach(function (it, ii) { if (!((+it.rcvd || 0) >= (+it.qty || 0))) open.push(ii); });
  if (!open.length) { toast(pur.qno + ': every line is already fully received.', 3000); return; }
  askConfirm('Mark ' + (open.length === 1 ? 'the 1 open line' : 'all ' + open.length + ' open lines') + ' of ' + pur.qno + ' (' + (pur.customer || '\u2014') + ') as fully received? Each line is set to its ordered quantity. You can type a smaller number in any Received box afterwards.',
    { title: 'Receive all', okLabel: 'Receive all' }, function () {
      var p = _byId(DB.purchases, id);
      if (!p || p.void) return;
      _purKeepSet(p);
      if (_serverMode()) { SrvSales.receiveAll(p, open); return; }
      open.forEach(function (ii) { if (p.items[ii]) p.items[ii].rcvd = +p.items[ii].qty || 0; });
      p.updatedAt = _nowIso();
      log('Product order ' + p.qno + ': all lines received');
      if (persistDB() !== false) toast('Saved: ' + p.qno + ', ' + open.length + (open.length === 1 ? ' line' : ' lines') + ' fully received', 2500);
      go('purchase');
    });
}
function voidPurchase(id) {
  if (!_needSalesAdmin()) return;
  var pur = _byId(DB.purchases, id);
  if (!pur || pur.void) return;
  var cv = SalesUtils.canVoidPurchase(pur);                  // goods already received: blocked
  if (!cv.ok) {
    _infoDialog('Cannot void this product order',
      'The product order for <b>' + esc(pur.qno) + '</b> has <b>' + Safe.num(cv.received,0) + '</b> unit' + (cv.received === 1 ? '' : 's') + ' received.<br>' +
      'A list with received goods stays on record. If the received quantities were entered by mistake, set them back to 0 first.');
    return;
  }
  _reasonDialog({
    title: 'Void product order',
    intro: 'Void the product order for <b>' + esc(pur.qno) + '</b> (' + esc(pur.customer||'—') + ')? It stays on record, marked void.',
    okLabel: 'Void product order',
    onOk: function(reason) {
      if (_serverMode()) { SrvSales.voidPO(pur, reason); return; }
      pur.void = true; pur.voidReason = reason; pur.voidedAt = _nowIso(); pur.updatedAt = _nowIso();
      log('Voided product order ' + pur.qno + ' — ' + reason);
      _updateCounts(); persistDB(); go('purchase');
    }
  });
}


function printPO(id) {
  if (!_needPage('purchase')) return;
  if (_serverMode()) { Store.get('purchaseOrders', id).then(function(raw){ _printPODoc(SrvSales.mapPO(raw)); }, function(e){ SrvSales.fail(e); }); return; }   // printed from the SAVED record
  const pur = DB.purchases.find(p=>p.id==id); if(!pur) return;
  _printPODoc(pur);
}
function _printPODoc(pur) {
  function line(it){ return round2((+it.qty||0)*(+(it.pRate!==undefined?it.pRate:it.rate)||0)); }
  const tot = round2(pur.items.reduce((s,i)=>s+line(i),0));
  const noPriceN = pur.items.filter(function(i){ return !(+(i.pRate!==undefined?i.pRate:i.rate)||0); }).length;      // lines with no rate print "Price on request", not 0.00
  const rows = pur.items.map((it,i)=>{
    const p=gPr(it.pid), b=gB(it.bid);
    const name = it.n || (p?p.n:it.pid), spec = _purItemSpec(it), brand = it.make || (b?b.n:'');
    const rate = +(it.pRate!==undefined?it.pRate:it.rate)||0;
    const extra = [it.vendor ? 'Vendor: ' + it.vendor : '', it.poNote || it.note || ''].filter(Boolean).join(' · ');
    return '<tr><td class="c">'+(i+1)+'</td>' +
      '<td><div class="dsc">'+esc(name)+'</div>'+(spec?'<div class="sub">'+esc(spec)+'</div>':'')+(extra?'<div class="sub">'+esc(extra)+'</div>':'')+'</td>' +
      '<td>'+(brand?esc(brand):'—')+'</td>' +
      '<td class="c num">'+esc(String(it.qty))+' '+esc(unitOf(it.pid))+'</td>' +
      (rate ? '<td class="r num">₹'+fmtm(rate)+'</td><td class="r num" style="font-weight:700">₹'+fmtm(line(it))+'</td></tr>'
            : '<td class="r" colspan="2">Price on request</td></tr>');
  }).join('');
  var poBody =
    '<div class="pg">' + printButtons() +
    printLetterhead(
      (pur.void ? '<div style="position:fixed;top:42%;left:0;right:0;text-align:center;font-size:130px;font-weight:800;letter-spacing:.1em;color:rgba(215,0,21,.20);transform:rotate(-22deg);pointer-events:none;z-index:9">VOID</div>' : '') +
      '<div class="doc-ttl">PRODUCT ORDER' + (pur.void ? ' (VOID)' : '') + '</div>' +
      (pur.no ? '<div class="doc-no">' + esc(pur.no) + '</div>' : '') +
      '<div class="doc-meta">Date: ' + esc(fmtDate(pur.date)||'') + '</div>' +
      '<div class="doc-meta">Against quote: ' + esc(pur.qno || '') + '</div>') +
    '<div class="parties">' +
      '<div class="party"><div class="lbl">Customer</div><div class="pname">' + esc(pur.customer || '—') + '</div></div>' +
      '<div class="party"><div class="lbl">Project</div><div class="pname">' + esc(_purProject(pur) || '—') + '</div></div>' +
    '</div>' +
    '<div class="items"><table><thead><tr><th class="c" style="width:30px">Sr</th><th>Item</th><th style="width:100px">Brand</th>' +
      '<th class="c" style="width:46px">Qty</th><th class="r" style="width:90px">Rate ₹</th><th class="r" style="width:100px">Amount ₹</th></tr></thead><tbody>' + rows +
      '<tr class="tot"><td colspan="5" class="r" style="font-weight:700">TOTAL</td><td class="r num" style="font-weight:700">₹' + fmtm(tot) + '</td></tr></tbody></table></div>' +
    (noPriceN ? '<div class="fine" style="margin-top:8px">' + noPriceN + (noPriceN === 1 ? ' item has' : ' items have') + ' no price: the total is not final.</div>' : '') +
    '<div class="foot"><div class="fine">' + esc(CO.name || 'MY SOLAR') + ' · ' + esc(pur.no || ('PO for ' + (pur.qno || ''))) + '</div>' + printSignature() + '</div>' +
    '</div>';
  _openPrintWindow('PO-' + (pur.qno == null ? '' : pur.qno), printCss(), poBody, 'Popup blocked, so nothing was printed. Allow popups for this site in the browser address bar and try again.');
}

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
/* a visible label that is not a <label for> still names its field (run again by a form that redraws its own body) */
function _moNameFields() {
  var mb = document.getElementById('mo-b'), rows = mb && mb.querySelectorAll ? mb.querySelectorAll('.mo-field-row') : [];
  Array.prototype.forEach.call(rows, function (row) {
    var lbl = row.querySelector('.mo-field-lbl'); if (!lbl) return;
    Array.prototype.forEach.call(row.querySelectorAll('input,select,textarea'), function (f) {
      if (!f.getAttribute('aria-label') && !(f.labels && f.labels.length)) f.setAttribute('aria-label', lbl.textContent.trim());
    });
  });
}

function openMo(a, b, c, d) {
  // Detect 3-arg vs 4-arg call: if d is defined, first arg is id (ignored)
  var title = (d !== undefined) ? b : a;
  var body  = (d !== undefined) ? c : b;
  var ok    = (d !== undefined) ? d : c;
  // A dialog may replace the footer buttons (see _moFooter); put the default Discard / Save back first
  var _mf = document.getElementById('mo-f');
  if (_mf && (_mf.getAttribute('data-custom') || !document.getElementById('mo-ok'))) {
    _mf.innerHTML = '<button class="btn btn-secondary" onclick="moDismiss()">Cancel</button><button class="btn btn-primary" id="mo-ok" onclick="moOk()">Save</button>';
    _mf.removeAttribute('data-custom');
  }
  if (typeof specPopEnd === 'function') specPopEnd();      // another window is not the BOM Master
  setMoSize('');                                  // back to the default width (a dialog that needs more calls setMoSize after openMo)
  _moTrigger = document.activeElement || null; _moTriggerKey = _openerKey(_moTrigger);
  document.getElementById('mo-h').textContent = title;
  var _moov=document.querySelector('.mo-ov');
  if(_moov){_moov.setAttribute('aria-label', title);_moov.removeAttribute('aria-hidden');}
  // body is dialog MARKUP built by the caller (every data value in it already went through esc / Safe.*); title is text (textContent above)
  document.getElementById('mo-b').innerHTML = Safe.raw(body);
  _moNameFields();
  document.getElementById('mo').classList.add('on');
  _moOk = ok || null; _moDirty = false; _moWatch();
  var _noBtn = document.querySelector('#mo-f .btn-secondary');
  if (_noBtn) _noBtn.textContent = ok ? 'Cancel' : 'Close';     // nothing to save = nothing to cancel
  var _okBtn = document.getElementById('mo-ok');
  _okBtn.style.display = ok ? '' : 'none';
  _okBtn.textContent = 'Save';                    // a dialog that wants another label (Add user, Reset password) sets it after openMo; never keep the last dialog's label
  setTimeout(function(){
    var el=document.querySelector('#mo-b input,#mo-b select,#mo-b textarea,#mo-b button:not(.o_info_btn):not([style*="display:none"])') || document.querySelector('#mo .mo-close');   // read-only dialogs (help, activity): the close button
    if(el)el.focus();
  },60);
}
/* Dialog width by CSS class (css/shell.css .mo-xs/.mo-sm/.mo-md/.mo-lg), not by inline style. A new dialog starts at the default width. */
var MO_SIZES = ['xs', 'sm', 'md', 'lg', 'record'];
function setMoSize(size) {
  var bx = document.querySelector('.mo-bx'); if (!bx) return;
  MO_SIZES.forEach(function (s) { bx.classList.remove('mo-' + s); });
  if (MO_SIZES.indexOf(size) >= 0) bx.classList.add('mo-' + size);
}
function closeMo() {
  if (typeof purDlgId !== 'undefined' && purDlgId != null) {      // a box of the items window still being typed in saves before the window goes
    var _pae = document.activeElement; if (_pae && _pae.dataset && _pae.dataset.ii != null && _pae.blur) _pae.blur();
    purDlgId = null;
  }
  _moDirty = false;
  document.getElementById('mo').classList.remove('on');
  if (typeof prodCopyClose === 'function') prodCopyClose();
  if (typeof specPopEnd === 'function') specPopEnd();
  if (window._moReset) window._moReset();
  _moOk = null;
  var _moov=document.querySelector('.mo-ov');
  if(_moov) _moov.setAttribute('aria-hidden','true');
  _focusAfterDialog(_moTrigger);
  _moTrigger=null;
}
/* Back to the control that opened the dialog. A control that is gone or hidden (an item of the name menu closes its menu when pressed, a list row was redrawn)
   cannot take the focus: use the button of the menu it was in, else the page content, instead of dropping the keyboard user at the top of the page. */
/* the opener may be drawn again while the window is open (the page redraws): it is found again by its id, else by its name on the page */
function _openerKey(el) {
  if (!el || el === document.body || !el.getAttribute) return null;
  return { id: el.id || '', tag: el.tagName, label: String(el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) };
}
function _findOpener(k) {
  if (!k) return null;
  var el = k.id ? document.getElementById(k.id) : null;
  if (!el && k.label) el = Array.prototype.filter.call(document.querySelectorAll('#cnt ' + k.tag.toLowerCase()), function (c) { return String(c.getAttribute('aria-label') || c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) === k.label && c.getClientRects().length > 0; })[0] || null;
  return el;
}
var _moTriggerKey = null;
function _focusAfterDialog(t) {
  try {
    if (t && document.body.contains(t) && t.getClientRects().length > 0 && typeof t.focus === 'function') { t.focus(); return; }
    var again = _findOpener(_moTriggerKey); _moTriggerKey = null;
    if (again && again.focus) { again.focus(); return; }
    var host = t && t.closest ? t.closest('#user-menu, #co-dd, #help-menu, #recent-dd') : null;
    var map = { 'user-menu': '.hd-user-chip', 'co-dd': '.hd-company-chip', 'help-menu': '#sftr-help-btn', 'recent-dd': '.hd-btn[aria-haspopup]' };
    var alt = host && map[host.id] ? document.querySelector(map[host.id]) : null;
    if (!alt) alt = document.getElementById('cnt');
    if (alt) alt.focus({preventScroll: true});
    /* the opener is gone and the fallback cannot take focus: first control of the page, so the keyboard never starts again from the top */
    if (document.activeElement === document.body || !document.activeElement) { var firstCtl = document.querySelector('#cnt button, #cnt a[href], #cnt input, #cnt select'); if (firstCtl && firstCtl.getClientRects().length) firstCtl.focus({preventScroll: true}); }
  } catch (e) { /* focus is a convenience: the dialog is closed either way */ }
}
function _closeMo(e) { if (e.target === document.getElementById('mo')) moDismiss(); }
/* A person closes a form window (Esc, X, a click outside, Cancel): if something was typed or changed in it, ask first (Keep editing is the default).
   A window with nothing to save, or with nothing changed, closes at once. Code that closes the window after a save still calls closeMo() directly. */
var _moDirty = false;
function _moWatch() {
  var b = document.getElementById('mo-b'); if (!b || b._dirtyW || !b.addEventListener) return;
  b._dirtyW = 1;
  ['input', 'change'].forEach(function (ev) { b.addEventListener(ev, function (e) { var t = e.target; if (t && t.closest && t.closest('[data-nodirty]')) return; _moDirty = true; }); });
}
function moDismiss() {
  if (_moOk && _moDirty && typeof askConfirm === 'function' && !(typeof askOpen === 'function' && askOpen())) {
    askConfirm('You changed something in this window and have not saved it.', { title: 'Discard changes?', okLabel: 'Discard changes', cancelLabel: 'Keep editing', danger: true }, function () { closeMo(); });
    return;
  }
  closeMo();
}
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
  bankName: '',        // bank name (the old single "bank" field was name + account together)
  bank: '',            // account number / UPI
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
  docTypes: ['GST Certificate','PAN Card','Trade License','Shop Act License','MSME Certificate','IEC Code','Aadhaar Card','Electricity Bill','Company Incorporation','Director Aadhaar','Bank Statement','Cancelled Cheque','Agreement / Contract','Product Order','Other'],
  pricelistTypes: ['Standard','Wholesale','Retail','Distributor','Government / PSU','Special Project','Seasonal Offer'],
  ratings: ['A+','A','B+','B','C'],
  currencies: ['INR ₹','USD $','EUR €','AED د.إ'],
};

function _rAppSettings() {
  if (!_userCan('manage_users')) return '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">Admin access required</div></div>';
  function _ssel(id, val, opts, label) {
    return '<select id="'+esc(id)+'" style="width:auto"'+(label?' aria-label="'+esc(label)+'"':'')+' onchange="syncCOFromForm()" oninput="syncCOFromForm()">'+
      opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(val)===String(o[0])?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+
    '</select>';
  }
  // syncCOFromForm() reads every checkbox by id, so the handler is a constant (no code is passed in)
  function _stgl(id, val, label) {
    return '<label class="form-switch"><input type="checkbox" class="form-check-input" id="'+esc(id)+'" '+(val?'checked':'')+(label?' aria-label="'+esc(label)+'"':'')+' onchange="syncCOFromForm()"></label>';
  }
  // label and desc are plain text (escaped); ctrl is markup built right here from constants and numbers (Safe.raw)
  function _srow(label, desc, ctrl) {
    return '<div class="appl-section-row">' +
      '<div class="appl-row-l"><div class="appl-row-t" title="'+esc(desc)+'">'+esc(label)+'</div></div>' +
      '<div class="appl-row-r">'+Safe.raw(ctrl)+'</div>' +
    '</div>';
  }
  // one card per group: header (title + hint), rows below. Settings are saved as you change them, so this page has no Save button.
  return '<div class="settings-wrap set-cols"><div>' +
    settingsCard('App behaviour', '',
      _srow('Confirm before delete', 'Show a confirmation dialog before deleting master data (brands, products, customers ...). Kept in this browser only.',
        _stgl('co-confirm-del', CO.confirmDelete!==false, 'Confirm before delete')) +
      _srow('Auto-save interval', 'How often to auto-save your draft quote (seconds). Kept in this browser only.',
        '<input type="number" id="co-autosave" min="30" max="600" value="'+(Safe.num(CO.autoSaveInt,90)||90)+'" style="width:80px" aria-label="Auto-save interval in seconds" onchange="syncCOFromForm();coNumDone(this)" oninput="syncCOFromForm()"> s')) +
    settingsCard('Tax and discount defaults', '',
      _srow('GST rate %', 'GST percentage used on quotes when "Add GST" is ticked (0 is allowed). A saved quote keeps the rate it was saved with.',
        '<input type="number" id="co-gst-rate" min="0" max="100" step="0.01" value="'+Safe.num(coGstRate(),18)+'" style="width:80px" aria-label="GST rate in percent" onchange="syncCOFromForm();coNumDone(this)" oninput="syncCOFromForm()"> %') +
      _srow('Default discount %', 'Pre-fill discount percentage on all new quotes',
        '<input type="number" id="co-default-disc" min="0" max="100" value="'+Safe.num(CO.defaultDisc,0)+'" style="width:70px" aria-label="Default discount in percent" onchange="syncCOFromForm();coNumDone(this)" oninput="syncCOFromForm()"> %') +
      _srow('More quote defaults', 'Margin, quote number prefix, payment terms, delivery, validity, the default note and "GST is ticked by default" are set in Company Profile (Quote defaults).',
        '<button type="button" class="btn btn-secondary btn-sm" onclick="go(\'profile\')">Open Company Profile</button>')) +
    settingsCard('Display and formatting', '',
      _srow('Date format', 'The date is shown this way on screens, quotes and prints. Exports always use YYYY-MM-DD. Kept in this browser only.',
        _ssel('co-date-fmt', CO.dateFormat||'DD/MM/YYYY', [
          ['DD/MM/YYYY','DD/MM/YYYY (Indian)'],
          ['MM/DD/YYYY','MM/DD/YYYY (US)'],
          ['YYYY-MM-DD','YYYY-MM-DD (ISO)']
        ], 'Date format')) +
      _srow('How long messages stay', 'How long a pop-up message stays on screen. Kept in this browser only.',
        _ssel('co-toast-dur', CO.toastDuration||3000, [
          [2000,'2 seconds'],[3000,'3 seconds'],[5000,'5 seconds'],[8000,'8 seconds']
        ], 'How long messages stay'))) +
    lhTools('<span id="set-save" role="status" class="tx-sm tx-m"></span>') +
    '</div><div>' +
    '<h2 class="set-sec-h fw6" id="set-backup-h" style="font-size:18px;font-weight:600;margin:0 0 4px">Backup, export and import</h2>' +
    '<details class="adv" id="set-backup" open><summary class="btn btn-secondary">Backup, export and import</summary>' +
    settingsCard('Export', '',
      _srow('CSV separator', 'Used in CSV files made on this computer; files downloaded from the server keep their own format. Kept in this browser only.',
        _ssel('co-csv-sep', CO.csvSep||',', [
          [',','Comma ( , )'],[';','Semicolon ( ; )'],['tab','Tab']
        ], 'CSV separator'))) +
    rDataSettings() +   // REVIEW-accepted: markup from js/storage.js (Security-A scope)
    '</details>' +
  '</div></div>';
}


/* The company logo <img>. CO.logoData is stored data: only a png / jpeg / webp base64 data URL is ever put in src
   (SafeUI.logoSrc refuses svg and every other scheme), the alt text is escaped. kind picks one of our own styles. */
function _logoImg(kind) {
  var src = SafeUI.logoSrc(CO.logoData);
  if (!src) return '';
  var cls = kind==='profile' ? 'logo-img logo-img-profile' : kind==='preview' ? 'logo-img logo-img-preview' : 'logo-img logo-img-print';
  return '<img class="'+cls+'" src="'+Safe.href(src,{data:true})+'" alt="'+esc(CO.name||'Company Logo')+'">';
}
function _noLogoHtml() { return '<div class="logo-empty">'+svgIcon('doc',24)+'<span>No logo uploaded</span></div>'; }
function removeLogo() {
  if (_serverMode() && typeof MastersSrv!=='undefined') {         // the server removes the file at once (admin only); nothing is "pending" until a Save
    if(!_userCan('edit_profile')){toast('Only an admin can change the company profile.','warning');return;}
    askConfirm('Remove the company logo? It disappears from new prints.', { title:'Remove logo', okLabel:'Remove logo', danger:true }, function(){ MastersSrv.removeLogo(); });
    return;
  }
  CO.logoData = '';
  var p = document.getElementById('logo-preview'); if (p) p.innerHTML = _noLogoHtml();
  var up = document.getElementById('logo-up'); if (up) up.hidden = false;
  var b = document.getElementById('logo-remove-btn'); if (b) b.hidden = true;
  toast('Logo removed: click Save profile to keep it');
}
function rProfile() {
  if(!_userCan('edit_profile')) return '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">Admin access required</div><div class="o_nocontent_help">Only an administrator can change the company profile.</div></div>';
  var logoPreview = _logoImg('profile') || _noLogoHtml();
  var _card = function(title, body) {
    // title: constant text; body: markup built from pFld() / literals below (every value went through esc() there)
    return '<div class="o_card o_card_flush"><div class="card-hdr"><div class="card-hdr-title">'+Safe.raw(title)+'</div></div><div class="card-body flex col g3">'+Safe.raw(body)+'</div></div>';
  };

  return '<div class="profile-wrap">'+

    /* ── PAGE HEADER ── */
    '<div class="flex ic jb mb4 wrap g3">'+
      '<div>'+
        '<h2 class="page-title">Company Profile</h2>'+
        '<div id="co-save-status" class="tx-xs mt1 tx-m">&nbsp;</div>'+
        '<div class="flex ic g2 co-done">'+    /* how complete the profile is: on the Save line */
          Safe.raw((function(){        // progress bar markup: only a number (pct) comes from the data
            var miss=[['company name',CO.name],['address',CO.address],['phone',CO.phone],['GSTIN',CO.gstin],['bank details',CO.bank||CO.bankName],['logo',CO.logoData],['email',CO.email],['UPI ID',CO.upi]]
              .filter(function(f){return !f[1];}).map(function(f){return f[0];});     // constant names only
            var pct=Math.round((8-miss.length)/8*100);
            return '<div class="progress prog-90"><div class="progress-bar '+(pct>=80?'bg-success':'')+'" style="width:'+pct+'%"></div></div>'+
              '<span class="tx-xs tx-m">'+pct+'% profile complete'+(miss.length?'. Missing: '+miss.join(', '):'')+'</span>';
          })())+
        '</div>'+
      '</div>'+
      '<button type="button" onclick="saveCoProfile()" class="btn btn-primary">'+svgIcon('check')+'Save profile</button>'+
    '</div>'+


    '<div class="profile-grid gr2">'+

      /* ── LEFT COLUMN ── */
      '<div class="mod-wrap">'+

        _card('Company identity',
            pFld('Company name *','co-name',CO.name,"CO.name=this.value",'',80)+
            pFld('Tagline / slogan','co-tag',CO.tagline,"CO.tagline=this.value",'e.g. Solar Products & Solutions')+
            pFld('GSTIN','co-gst',CO.gstin,"CO.gstin=this.value",'e.g. 24AAAAA0000A1Z5'))+

        _card('Contact details',
            pFld('Full address','co-addr',CO.address,"CO.address=this.value",'Street, area',400)+
            pFld('City / location','co-city',CO.city||'','CO.city=this.value','e.g. Ahmedabad')+
            '<div class="gr2 g2">'+
              pFld('Phone / mobile','co-ph',CO.phone,"CO.phone=this.value",'+91 XXXXXXXXXX')+
              pFld('Email','co-em',CO.email,"CO.email=this.value",'info@example.com')+
            '</div>'+
            pFld('Website','co-web',CO.website,"CO.website=this.value",'www.example.com'))+

        _card('Bank and payment',
            pFld('Bank name','co-bankname',CO.bankName||'',"CO.bankName=this.value",'e.g. HDFC Bank, Limbdi branch')+
            pFld('Account No.','co-bank',CO.bank,"CO.bank=this.value",'e.g. 12345678901234')+
            pFld('IFSC code','co-ifsc',CO.ifsc,"CO.ifsc=this.value",'e.g. HDFC0001234')+
            pFld('UPI ID','co-upi',CO.upi||'',  "CO.upi=this.value",'e.g. 9999@upi'))+

        _card('Quote defaults',
            '<div class="gr2 g2 prefix-grid">'+
              pFld('Default margin % (on cost)','co-mgnd',(CO.marginDefault==null?20:CO.marginDefault),"syncCOFromForm()",'e.g. 20')+
              pFld('Quote prefix','co-qpfx',CO.quotePrefx,"CO.quotePrefx=this.value",'Q')+
            '</div>'+
            '<div><label class="form-label" for="co-terms">Payment terms</label>'+pickBox('co-terms',CO.termsDefault,termsList(),'CO.termsDefault=this.value;_coTouched()','Payment terms')+'</div>'+
            '<div class="gr2 g2">'+
              '<div><label class="form-label" for="co-del">Delivery timeline</label>'+pickBox('co-del',CO.deliveryDefault,deliveryList(),'CO.deliveryDefault=this.value;_coTouched()','Delivery timeline')+'</div>'+
              pFld('Quote validity (days)','co-val-days',(parseInt(CO.validityDefault,10)||30),"syncCOFromForm()",'30')+
            '</div>'+
            '<div>'+
              '<label class="form-label" for="co-note">Default note on quotation</label>'+
              '<textarea id="co-note" rows="2" oninput="CO.noteDefault=this.value;_coTouched()">'+esc(CO.noteDefault||'')+'</textarea>'+
            '</div>')+
        (_serverMode() && typeof MastersSrv!=='undefined' ? Safe.raw(MastersSrv.profileExtras()) : '')+      /* REVIEW triaged: built in js/srv-masters.js from pFld() (every value escaped) and constants */

      '</div>'+

      /* ── RIGHT COLUMN ── */
      '<div class="mod-wrap">'+

        _card('Company logo',
          '<div id="logo-preview" class="logo-box">'+
            logoPreview+
          '</div>'+
          '<div id="logo-up"'+(CO.logoData?' hidden':'')+'>'+
            '<span class="form-label" title="Up to 3 MB; an SVG is converted to PNG and every logo is resized to fit">Upload logo (PNG, JPG, WebP; SVG is converted)</span>'+
            '<label class="drop-zone">'+
              svgIcon('upload')+
              '<span>Click to choose file or drag &amp; drop</span>'+
              '<input type="file" accept="image/*" onchange="uploadLogo(this)" class="sr-only">'+
            '</label>'+
          '</div>'+
          '<div>'+
            '<span class="form-label">Logo position in print header</span>'+
            '<div class="gr3 g2">'+
              logoPos('left','Left',CO.logoPos)+
              logoPos('center','Center',CO.logoPos)+
              logoPos('right','Right',CO.logoPos)+
            '</div>'+
          '</div>'+
          '<button type="button" id="logo-remove-btn" class="btn btn-secondary btn-text-danger fit" onclick="removeLogo()"'+(CO.logoData?'':' hidden')+'>'+svgIcon('trash')+'Remove logo</button>')+

        _card('Quotation header preview',
          '<div id="co-hdr-preview" class="hdr-preview">'+
            coHeaderPreview()+
          '</div>'+
          '<div><button type="button" class="btn btn-secondary" onclick="go(\'profile\')">'+svgIcon('refresh')+'Refresh preview</button></div>')+


      '</div>'+
    '</div>'+
  '</div>';
}

/* Profile text field. label is our own constant markup (may contain &amp;); onchange is either 'syncCOFromForm()' or
   'CO.<field>=this.value': the second form is turned into data-k + coField(this), so no code string is ever copied
   into the page from the caller. */
var CO_TEXT_FIELDS = {name:1,tagline:1,gstin:1,address:1,phone:1,email:1,website:1,bankName:1,bank:1,ifsc:1,city:1,upi:1,quotePrefx:1,termsDefault:1,deliveryDefault:1,pan:1,state:1,pin:1,poPrefix:1};
var _coUnsaved = false;   // Company Profile: typed but not saved yet (prints already show it, the server and the next reload do not)
function coField(el) { var k = el && el.dataset && el.dataset.k; if (CO_TEXT_FIELDS[k] === 1) { CO[k] = el.value; _coTouched(); } }
function _showCoUnsaved() {
  var el = document.getElementById('co-save-status'); if (!el) return;
  el.textContent = 'Not saved: click Save profile';
  if (el.classList) { el.classList.add('text-primary'); el.classList.remove('text-success'); el.classList.remove('tx-m'); }
}
function _coTouched() { _coUnsaved = true; _showCoUnsaved(); }
/* switching company or signing out with typed, unsaved Company Profile changes: the same Stay / Leave question as a menu move */
function coAskUnsaved(run) {
  if (!_coUnsaved || !CURRENT_USER || window._coLeaveOk || typeof askConfirm !== 'function') return false;
  askConfirm('Your Company Profile changes are not saved yet. Leave this page and lose them?', { title: 'Unsaved Company Profile', okLabel: 'Leave', cancelLabel: 'Stay', focus: 'cancel' }, function () { window._coLeaveOk = true; try { run(); } finally { window._coLeaveOk = false; } });
  return true;
}
function _warnUnsavedProfile() {
  if (_coUnsaved) toast('Company Profile changes are not saved yet. Open Company Profile and click Save profile, or they will be lost.', 7000, 'warning');
  return _coUnsaved;
}
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('beforeunload', function (e) { if (_coUnsaved) { e.preventDefault(); e.returnValue = ''; } });
function pFld(label, id, val, onchange, placeholder, maxlen) {
  var m = /^CO\.([A-Za-z]+)=this\.value$/.exec(String(onchange));
  return '<div><label class="form-label" for="'+esc(id)+'">'+Safe.raw(label)+'</label>' +
    '<input id="'+esc(id)+'" value="'+esc(val||'')+'" placeholder="'+esc(placeholder||'')+'"'+(maxlen?' maxlength="'+Safe.num(maxlen,0)+'"':'')+' data-k="'+esc(m?m[1]:'')+'" oninput="'+(m?'coField(this)':'syncCOFromForm()')+'">'+
    '</div>';
}

function logoPos(val, label, current) {
  var on = (current === val);
  return '<label class="opt-chip'+(on?' on':'')+'" onclick="CO.logoPos=\''+Safe.js(val)+'\';_coUnsaved=true;go(\'profile\')">'+
    '<input type="radio" class="form-check-input" name="co-lp" value="'+esc(val)+'"'+(on?' checked':'')+'> '+esc(label)+'</label>';
}

/* a number box was left: say what was not saved, and show the value that was (above the maximum is handled in syncCOFromForm) */
function coNumDone(el) {
  if (!el || !el.getAttribute) return;
  var v = SU.parsePrice(el.value), lo = +el.getAttribute('min'), hi = +el.getAttribute('max'), name = el.getAttribute('aria-label') || 'This number';
  if (v === null || isNaN(v)) { toast(name + ' was not saved: type a number from ' + lo + ' to ' + hi + '.', 5000, 'warning'); return; }
  if (lo > 0 && v < lo) { el.value = lo; toast(name + ': allowed ' + lo + ' to ' + hi + '. ' + lo + ' was saved instead of ' + v + '.', 5000, 'warning'); }
}
function syncCOFromForm() {
  var m={'co-name':'name','co-tag':'tagline','co-gst':'gstin','co-addr':'address',
         'co-ph':'phone','co-em':'email','co-web':'website','co-bankname':'bankName','co-bank':'bank',
         'co-ifsc':'ifsc','co-upi':'upi','co-city':'city',
         'co-qpfx':'quotePrefx',
         'co-pan':'pan','co-state':'state','co-pin':'pin','co-popfx':'poPrefix',      // server-only fields (js/srv-masters.js draws them); absent on the page = untouched
         'co-terms':'termsDefault','co-del':'deliveryDefault',
         'co-note':'noteDefault'};
  // numeric fields: an empty or invalid entry never changes the saved value (and never turns into a default)
  var num={'co-mgnd':['marginDefault',0,99,'Default margin'],'co-gst-rate':['gstRate',0,100,'GST rate'],'co-default-disc':['defaultDisc',0,100,'Default discount'],'co-autosave':['autoSaveInt',30,600,'Auto-save interval'],'co-val-days':['_validityDays',1,3650,'Quote validity'],'co-maxdisc':['maxDiscountPctUser',0,100,'Discount limit for users']};
  var intervalChanged=false;
  /* while a key is being typed (input event) nothing is clamped, rewritten or announced: a half-typed 9 on the way to 90 is not an error.
     Out of range or empty, the saved value stays as it was. The change event / Save applies the limit once, shows it in the box and says it once. */
  var _ev=(typeof event!=='undefined'&&event)?event:null, typing=!!(_ev&&_ev.type==='input');
  Object.keys(num).forEach(function(id){
    var el=document.getElementById(id); if(!el) return;
    var raw=String(el.value==null?'':el.value).trim();
    var v=SU.parsePrice(el.value);
    if(raw===''){ el.classList.remove('is-invalid'); return; }          // empty = nothing typed: the saved value stays, the box is not red
    if(v===null||isNaN(v)){ el.classList.add('is-invalid'); return; }
    el.classList.remove('is-invalid');
    var spec=num[id], c=Math.max(spec[1],Math.min(spec[2],v));
    if(typing && c!==v) return;
    if(c!==v){
      el.value=c;
      toast(v>spec[2] ? spec[3]+' cannot be above '+spec[2]+'; kept '+c+'.' : spec[3]+' cannot be below '+spec[1]+'; kept '+c+'.',5000,'warning');
    }
    if(spec[0]==='_validityDays'){ CO.validityDefault=Math.round(c)+' Days'; if(_serverMode()) CO.validityDays=Math.round(c); }
    else { if(spec[0]==='autoSaveInt' && CO.autoSaveInt!==c) intervalChanged=true; CO[spec[0]]=c; }
  });
  var dt=document.getElementById('co-date-fmt'); if(dt) CO.dateFormat=dt.value;
  var cs=document.getElementById('co-csv-sep'); if(cs) CO.csvSep=cs.value;
  var td=document.getElementById('co-toast-dur'); if(td&&isFinite(+td.value)) CO.toastDuration=+td.value;
  var _chkMap={'co-confirm-del':'confirmDelete','co-gst-on':'gstDefaultOn'};
  Object.keys(_chkMap).forEach(function(id){
    var el=document.getElementById(id); if(el) CO[_chkMap[id]]=el.checked;
  });
  Object.keys(m).forEach(function(id){var el=document.getElementById(id);if(el)CO[m[id]]=el.value;});
  if(intervalChanged) applyAutoSaveInterval();
  if(PAGE==='profile') _coTouched();
  if(PAGE==='settings'){ _setSaveState('Saving…'); clearTimeout(window._setSaveT); window._setSaveT=setTimeout(function(){ var ok=persistCO()!==false, sent=_serverMode() && typeof MastersSrv!=='undefined' && MastersSrv.settingsAnswer; if(ok && sent) sent.then(function(s){ _setSaveState(s ? 'Saved' : 'Not saved'); }); else _setSaveState(ok ? 'Saved' : 'Not saved'); },400); }   // the Settings page has no Save button: settings are saved as you change them
}

function _setSaveState(text) { var s = document.getElementById('set-save'); if (s) s.textContent = text; }

/* Company Profile: light checks of what was typed, ALL in one pass (the server checks again). Empty is fine except the company name.
   Returns [{el, msg}] in page order; only boxes that are on the page are looked at. */
function coCheckProfile() {
  var bad = [], el, v;
  function box(id) { var e = document.getElementById(id); return e && e.value != null ? e : null; }
  function val(e) { return String(e.value).trim(); }
  function add(e, msg) { bad.push({ el: e, msg: msg }); }
  if ((el = box('co-name'))) { v = val(el).replace(/\s+/g, ' '); if (!v) add(el, 'Company name is required.'); else if (v.length > 80) add(el, 'Company name can have at most 80 characters (it has ' + v.length + ').'); else if (/[<>"]/.test(v)) add(el, 'The name cannot contain < > or ".'); }      // the same rule as Add Company
  if ((el = box('co-tag')) && (v = val(el)) && /[<>"]/.test(v)) add(el, 'The tagline cannot contain < > or ".');
  if ((el = box('co-gst')) && (v = val(el)) && !SU.checkGSTIN(v)) add(el, 'GSTIN should be 15 characters, for example 24AAAAA0000A1Z5.');
  if ((el = box('co-ph')) && (v = val(el)) && !SU.checkPhone(v)) add(el, 'Phone should have 10 to 13 digits.');
  if ((el = box('co-em')) && (v = val(el)) && !SU.checkEmail(v)) add(el, 'That does not look like an email address (name@company.com).');
  if ((el = box('co-web')) && (v = val(el))) {
    var host = v.replace(/^[A-Za-z][A-Za-z0-9+.-]*:\/\//, '').split(/[\/?#:]/)[0];
    if (/\s/.test(v) || !/^[^\s.]+(\.[^\s.]+)+$/.test(host)) add(el, 'That does not look like a website address (for example www.example.com).');
  }
  if ((el = box('co-bank')) && (v = val(el)) && !/^\d{6,20}$/.test(v.replace(/[\s-]/g, ''))) add(el, 'Account number should be 6 to 20 digits.');
  if ((el = box('co-ifsc')) && (v = val(el)) && !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(v)) add(el, 'IFSC should be 4 letters, a zero and 6 letters or digits, for example HDFC0001234.');
  if ((el = box('co-upi')) && (v = val(el)) && !/^[^\s@]+@[^\s@]+$/.test(v)) add(el, 'UPI ID should have one @ in it, for example 9999999999@upi.');
  if ((el = box('co-pan')) && (v = val(el)) && !SU.checkPAN(v)) add(el, 'PAN should be 10 characters, for example AAAAA0000A.');
  if ((el = box('co-pin')) && (v = val(el)) && !/^\d{6}$/.test(v)) add(el, 'PIN code should be 6 digits.');
  [['co-qpfx', 'Quote prefix'], ['co-popfx', 'Product order prefix']].forEach(function (p) {
    if (!(el = box(p[0]))) return;
    v = val(el);
    var ok = (_serverMode() && typeof MastersSrv !== 'undefined') ? MastersSrv.prefixOk(v) : /^[A-Za-z0-9-]{1,8}$/.test(v);
    if (!ok && (v || p[0] === 'co-qpfx')) add(el, p[1] + ': 1 to 8 letters or digits, a hyphen only inside (for example Q or MS-A).');
  });
  [['co-mgnd', 'Default margin', 0, 99], ['co-val-days', 'Quote validity', 1, 3650], ['co-maxdisc', 'Discount limit for users', 0, 100]].forEach(function (n) {
    if (!(el = box(n[0]))) return;
    v = val(el);
    if (v !== '' && (SU.parsePrice(v) === null || isNaN(SU.parsePrice(v)))) add(el, n[1] + ' should be a number from ' + n[2] + ' to ' + n[3] + '.');
  });
  bad.sort(function (a, b) { return a.el.compareDocumentPosition ? (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1) : 0; });
  return bad;
}
/* a red line under each bad box (read by screen readers), the first bad box gets the cursor; typing in a box clears its own line */
function coShowProblems(bad) {
  var root = document.querySelector('.profile-wrap') || document;
  if (typeof _fieldsReset === 'function') _fieldsReset(root);
  bad.forEach(function (b) {
    var e = b.el, host = e.parentNode, id = 'co-err-' + e.id, d = document.createElement('div');
    d.className = 'field-err'; d.id = id; d.setAttribute('role', 'alert'); d.setAttribute('data-fe', '1'); d.textContent = b.msg;
    if (host) host.appendChild(d);
    e.classList.add('is-invalid'); e.setAttribute('aria-invalid', 'true'); e.setAttribute('aria-describedby', id); e._feId = id;
    if (!e._coInv) { e._coInv = true; e.addEventListener('input', function () { if (typeof _fieldGood === 'function') _fieldGood(e); }); }
  });
  var first = bad[0] && bad[0].el;
  if (first) { try { first.scrollIntoView({ block: 'center' }); first.focus(); } catch (e) { /* the red lines are the message */ } }
}
function saveCoProfile(){
  if(!_userCan('edit_profile')){toast('Only an admin can change the company profile.','warning');return;}
  if(PAGE!=='profile'){toast('Go to Company Profile to save.','warning');return;}
  syncCOFromForm();
  var _bad=coCheckProfile();
  if(_bad.length){ coShowProblems(_bad); toast('Nothing was saved. '+(_bad.length===1?'One box needs':_bad.length+' boxes need')+' attention: see the red '+(_bad.length===1?'line':'lines')+'.','warning'); return; }
  if(typeof _fieldsReset==='function') _fieldsReset(document.querySelector('.profile-wrap')||document);
  var _nm=String(CO.name||'').trim().replace(/\s+/g,' ');
  if(!_nm){toast('Company name is required.','warning');return;}
  if(_nm.length>80){toast('Company name can have at most 80 characters (it has '+_nm.length+').','warning');return;}
  if(_serverMode() && typeof MastersSrv!=='undefined'){          // the server holds the profile: validate what it validates, then save and wait for its answer
    var _sp=String(CO.quotePrefx==null?'':CO.quotePrefx).trim();
    if(!MastersSrv.prefixOk(_sp)){toast('Quote prefix: 1 to 8 letters or digits, a hyphen only inside (for example Q or MS-A).','warning');return;}
    CO.name=_nm; CO.quotePrefx=_sp;
    return MastersSrv.saveProfile();
  }
  var _pf=String(CO.quotePrefx==null?'':CO.quotePrefx).trim();
  if(!/^[A-Za-z0-9-]{1,8}$/.test(_pf)){toast('Quote prefix: 1 to 8 letters, digits or "-" (for example Q or MS-).','warning');return;}
  CO.name=_nm; CO.quotePrefx=_pf;
  var _gs=String(CO.gstin||'').trim().toUpperCase(); CO.gstin=_gs;
  var wantLogo=CO.logoData||'', oldLogo='';
  try{oldLogo=localStorage.getItem(_ckey('co_logo'))||'';}catch(e){}
  var logoOk=true;
  if(wantLogo!==oldLogo){
    logoOk=_saveLogoIfChanged();
    if(!logoOk){
      CO.logoData=oldLogo;
      var prev=document.getElementById('logo-preview');
      if(prev) prev.innerHTML=SafeUI.logoSrc(oldLogo)?'<img class="logo-img logo-img-profile" src="'+Safe.href(SafeUI.logoSrc(oldLogo),{data:true})+'" alt="Company logo">':_noLogoHtml();
    }
  }
  if(!lsWrite(_ckey('co'),JSON.stringify(_coRecord()),'the company profile')) return;
  _coUnsaved=false;
  // keep the company list (header, switcher) in step with the profile
  var rec=COMPANIES.find(function(c){return c.id===CURRENT_COMPANY_ID;});
  if(rec){ ['name','tagline','address','phone','email','gstin','website','quotePrefx'].forEach(function(k){rec[k]=CO[k]||'';}); _saveCompanies(); _updateHeaderUser(); }   // COMPANIES is the source of truth for these (loadCoFromCompany)
  if(_gs&&!SU.checkGSTIN(_gs)) setTimeout(function(){toast('Please check the GSTIN: it should be 15 characters, for example 24AAAAA0000A1Z5.',9000,'warning');},400);
  if(logoOk) toast('Company Profile saved',3000,'success');
  else toast('Profile saved, but the logo could NOT be saved (browser storage is full). The previous logo was kept.',9000,'error');
  var hprev=document.getElementById('co-hdr-preview');
  if(hprev) hprev.innerHTML=coHeaderPreview();
  refreshProfileStatus();
}

function refreshProfileStatus() {
  if (_coUnsaved) { _showCoUnsaved(); return; }
  if (_serverMode() && typeof MastersSrv!=='undefined') { MastersSrv.profileStatus('Saved'); return; }
  var el = document.getElementById('co-save-status');
  if (el) {
    var saved = false; try { saved = !!localStorage.getItem(_ckey('co')); } catch(e) {}
    el.textContent = saved ? 'Profile saved to browser' : '\u00a0';
    el.classList.toggle('text-success', saved); el.classList.toggle('text-primary', !saved); el.classList.remove('tx-m');
  }
}

function coHeaderPreview() {
  var logoHtml = _logoImg('preview');
  var pos = CO.logoPos;
  var nameBlock = '<div class="hp-name">'+esc(CO.name)+'</div>' +
    (String(CO.tagline||'').trim() ? '<div class="hp-sub">'+esc(CO.tagline)+'</div>' : '') +
    (function(){                                                       // the same lines as printLetterhead(); no lone dot when a part is empty
      function line(parts, sep){ parts=parts.filter(function(x){return String(x||'').trim();}); return parts.length ? '<div class="hp-sub">'+parts.join(sep)+'</div>' : ''; }
      var dot=' &nbsp;&middot;&nbsp; ';
      return line([CO.address, CO.city && CO.city !== CO.address ? CO.city : '', [CO.state, CO.pin].filter(Boolean).join(' ')].filter(Boolean).map(esc), ', ') +
        line([CO.phone ? 'Phone: '+esc(CO.phone) : '', CO.email ? esc(CO.email) : '', CO.website ? esc(CO.website) : ''], dot) +
        line([CO.gstin ? 'GSTIN: '+esc(CO.gstin) : '', CO.pan ? 'PAN: '+esc(CO.pan) : ''], dot);
    })();
  if (pos === 'right') {
    return '<div class="hp-row hp-between">'+nameBlock+logoHtml+'</div>';
  } else if (pos === 'center') {
    return '<div class="hp-row hp-center">'+
      (logoHtml?'<div class="mb2">'+logoHtml+'</div>':'')+nameBlock+'</div>';
  } else {
    return '<div class="hp-row">'+
      (logoHtml?'<div class="shrink">'+logoHtml+'</div>':'')+'<div>'+nameBlock+'</div></div>';
  }
}

function uploadLogo(input) {
  if(!_userCan('edit_profile')){toast('Only an admin can change the company profile.','warning');return;}
  var file = input.files[0];
  if (!file) return;
  if (!/^image\//i.test(file.type || '')) { toast('Please choose an image file (PNG, JPG or WEBP).', 'warning'); return; }
  if (file.size > 3 * 1024 * 1024) {
    toast('Logo "' + file.name + '" is ' + (file.size / 1048576).toFixed(1) + ' MB. Use a picture under 3 MB.', 'warning');
    return;
  }
  var reader = new FileReader();
  reader.onload = function(e) {
    var raw = e.target.result;
    var img = new Image();
    img.onload = function() {
      /* the picture must really decode: a text file renamed .png never gets here with a size */
      if (!(img.naturalWidth > 0) || !(img.naturalHeight > 0)) { toast('That file is not a usable logo image (it has no width or height). Use PNG, JPG or WebP.', 'warning'); return; }
      var canvas = document.createElement('canvas');
      var mH = 200, mW = 400;
      var ratio = Math.min(mW / img.width, mH / img.height, 1);
      canvas.width  = Math.round(img.width  * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      var out = canvas.toDataURL('image/png', 0.85);
      if (!validLogoDataUrl(out)) { toast('That image could not be converted to a PNG logo. Try another file.', 'warning'); return; }
      if (_serverMode() && typeof MastersSrv!=='undefined') {     // server: the PNG is uploaded at once (PNG/JPEG/WebP, 1 MB, checked again by the server); the preview shows what the server stored
        canvas.toBlob(function(blob){ if (!blob) { toast('That image could not be converted to a PNG logo. Try another file.', 'warning'); return; } MastersSrv.uploadLogo(blob, 'logo.png'); }, 'image/png');
        return;
      }
      CO.logoData = out;
      applyLogoPreview();
    };
    // the picture could not be decoded at all: it is NOT accepted (no fallback to the raw file)
    img.onerror = function() { toast('That file could not be read as an image. Use a real PNG, JPG or WebP picture.', 'warning'); };
    // REVIEW-accepted: raw is the data URL of the file the user just picked; it is only decoded by an off-screen Image
    // (to be redrawn as PNG on a canvas), never inserted into the page, and only an image/* data URL is accepted.
    if (!/^data:image\//i.test(String(raw))) { toast('That file is not an image.', 'warning'); return; }
    img.src = raw;
    function applyLogoPreview() {
      var prev = document.getElementById('logo-preview');
      if (prev) prev.innerHTML = _logoImg('profile');
      var up = document.getElementById('logo-up'); if (up) up.hidden = true;
      var hp = document.getElementById('co-hdr-preview');
      if (hp) hp.innerHTML = coHeaderPreview();
      var rmv = document.getElementById('logo-remove-btn');
      if (rmv) rmv.hidden = false;
      toast('Logo ready: click Save profile to keep it');
    }
  };
  reader.onerror = function() { toast('The logo file could not be read. Choose the file again, or try another picture.', 'warning'); };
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
  if (src === BLD && typeof SrvSales !== 'undefined' && SrvSales.on() && !_canViewCost()) { var _pv = SrvSales.previewTotals(); if (_pv) return _pv; }   // role without cost: the server's figure when it has arrived
  return computeTotals(bomsForTotals(src.boms), totalsOpts(src));
}
function calcAllBoms() {
  var T = calcQuoteTotals(BLD);
  var boms = (BLD && BLD.boms) || [];
  var bomSummaries = boms.map(function (bom, i) {
    var L = T.lines[i];
    var rows = (bom.items || []).map(function (it, j) {
      var li = L.items[j];
      return Object.assign({}, it, { rate: li.unitCost, tot: li.cost, itemMgn: li.markup, unitSell: li.unitSell, sell: li.amount, boxes: L.qty });
    });
    return { bom: bom, rows: rows, cost: L.cost, unitCost: L.unitCost, unitSell: L.unitSell, sell: L.amount,
             bomQty: L.qty, miss: rows.filter(function (r) { return r.pid && r.rate === 0; }).length };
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
  go('build'); toast('BOM '+n+' added');
}
function removeBOM(idx) {
  if(!BLD.boms[idx]) return;
  askConfirm('Remove "'+BLD.boms[idx].name+'"?', {title:'Remove BOM', okLabel:'Remove BOM', danger:true}, function(){
    if(!BLD.boms[idx]) return;
    bldSnap('Remove BOM');
    BLD.boms.splice(idx,1);
    if(BLD.activeBom>=BLD.boms.length) BLD.activeBom=Math.max(0,BLD.boms.length-1);
    go('build');
  });
}
function switchBOM(idx){BLD.activeBom=idx;go('build');}
function renameBOM(idx,name){
  if(!BLD.boms[idx]) return;
  BLD.boms[idx].name=name;
  // Update the BOM tab label immediately without full re-render
  var tabEl=document.querySelector('.bom-tab[data-bom-idx="'+idx+'"] .bom-tab-name');
  if(tabEl) tabEl.textContent=name;
  var side=document.querySelectorAll('.ad-name')[idx]; if(side && side!==document.activeElement){ side.value=name; side.title=name; }
  /* every other place that shows this name (the BOM name box of step 2, the box of step 1) follows at once, except the box being typed in */
  if (idx === BLD.activeBom) Array.prototype.forEach.call(document.querySelectorAll('input.bom-name-in'), function (n) { if (n !== document.activeElement) n.value = name; });
  autoSaveSchedule();
}
/* show the value that is really used in the box being edited (it keeps focus until the change event is done) */
function _showClamped(v) {
  var el = (typeof document !== 'undefined') ? document.activeElement : null;
  if (el && el.tagName === 'INPUT' && +el.value !== v) el.value = v;
}
/* Margin of one BOM = the margin of its products. Typing it sets every product of the BOM; a product changed on its own makes this the
   cost-weighted average (shown with "avg"), and the quote margin line shows the average of the whole quote. */
function _bomMgnInfo(bs, bom) {
  var base = (bom && bom.margin !== null && bom.margin !== undefined) ? +bom.margin : +BLD.margin;
  var rows = ((bs && bs.rows) || []).filter(function (r) { return r.pid; });
  if (!rows.length) return { v: round2(base), mixed: false };
  var first = round2(rows[0].itemMgn), mixed = rows.some(function (r) { return Math.abs(round2(r.itemMgn) - first) > 0.005; });
  if (!mixed) return { v: first, mixed: false };
  var c = bs.unitCost, s = bs.unitSell;
  return { v: c > 0 ? round2((s - c) / c * 100) : first, mixed: true };
}
/* the margin of the whole quote as it really is: the quote margin while nothing has its own margin, else the average over all products */
function _quoteMgnShown(all) {
  var T = all && all.totals, base = +BLD.margin || 0; if (!T || !(T.cost > 0)) return base;
  var eff = round2((T.subtotal - T.cost) / T.cost * 100);
  return Math.abs(eff - base) > 0.05 ? eff : base;
}
function setBomMarginAll(idx, val) {
  var bom = BLD.boms[idx]; if (!bom) return;
  var raw = String(val === null || val === undefined ? '' : val).trim(), n = null;
  if (raw !== '') {
    n = +raw;
    if (!isFinite(n) || n < 0 || n > 100) { toast('BOM margin % must be from 0 to 100', 'warning'); _rebuildHere(); return; }
    n = round2(n);
  }
  bldSnap('Set BOM margin');
  bom.margin = n;                                                   // empty = back to the quote margin
  (bom.items || []).forEach(function (it) { if (it.mr !== null && it.mr !== undefined) { it.mr = null; it.mrClear = true; } });   // the BOM margin is for every product
  autoSaveSchedule(); _rebuildHere();
}
function setBomMargin(idx,val){
  bldSnapDebounced('Set BOM margin');
  if(BLD.boms[idx]){
    var blank=(val===''||val===null||val===undefined||isNaN(+val));
    if(blank && String(val==null?'':val).trim()!==''){           // letters: the margin stays as it was
      var s2k=document.getElementById('s2-bom-mk'), oldMk=BLD.boms[idx].margin; if(s2k) s2k.value=(oldMk===null||oldMk===undefined)?'':oldMk;
      toast('BOM margin must be from 0 to 100%. The margin was not changed.','warning'); return;
    }
    if(blank) toast('BOM margin cleared: it follows the quote margin.','info');
    var n=blank?null:Math.max(0,Math.min(100,+val));
    if(n!==null&&_serverMode()) n=round2(n);
    BLD.boms[idx].margin=n;
    if(!blank&&n!==+val){ _showClamped(n); toast(round2(+val)===n||(+val>0&&+val<100)?'Margin rounded to '+n+'%.':'BOM margin must be from 0 to 100%. It was set to '+n+'%.','warning'); }
    var s2Mk=document.getElementById('s2-bom-mk');              // the box must show what is used, also after Tab/click moved the focus (QA-2)
    if(s2Mk&&idx===BLD.activeBom&&!blank&&+s2Mk.value!==n) s2Mk.value=n;
  }
  updSum();refreshPerBomPrices();autoSaveSchedule();
}
/* fromInput = true while the user is typing in the qty box: never rewrite what they typed. */
function setBomQty(idx, val, fromInput) {
  if (!BLD.boms[idx]) return;
  if (fromInput && (val === '' || isNaN(+val) || +val < 1)) return;   /* wait until a valid number is typed */
  var _bqMax = _serverMode() ? 10000 : QTY_MAX;
  var newQty = Math.min(_bqMax, Math.max(1, Math.round(+val) || 1));
  if (!fromInput && +val !== newQty) {
    _showClamped(newQty);
    if (+val > _bqMax) toast('Maximum number of boxes is ' + fmt(_bqMax) + '. It was set to ' + fmt(_bqMax) + '.', 'warning');
    else if (!(+val >= 1)) toast('Number of boxes must be at least 1. It was set to 1.', 'warning');
    else toast('Number of boxes must be a whole number. ' + val + ' was rounded to ' + newQty + '.', 'warning');
  }
  bldSnapDebounced('Set BOM qty');
  BLD.boms[idx].qty = newQty;
  // Sync the DOM input value so +/- buttons show correct number (not while typing)
  var qEl = document.getElementById('s3-bom-qty-' + idx);
  if (!fromInput && qEl && +qEl.value !== newQty) qEl.value = newQty;
  // Sync Step 2 qty inputs if currently on build page
  if (idx === BLD.activeBom && typeof PAGE !== 'undefined' && PAGE === 'build') {
    var s2In = document.getElementById('s2-bom-qty');          // Step 2 shows the active BOM only: it must show the quantity that is really used (QA-2)
    if (s2In && !fromInput && +s2In.value !== newQty) s2In.value = newQty;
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
  /* server mode, role without cost: template rates are not sent to this role, so for the wizard the server's figure decides what has no price */
  var T=(typeof SrvSales!=='undefined' && SrvSales.on() && SrvSales.previewTotals && typeof BLD!=='undefined' && BLD && boms===BLD.boms) ? SrvSales.previewTotals() : null;
  (boms||[]).forEach(function(b,bi){
    (b.items||[]).forEach(function(it,ii){
      var li=T&&T.lines[bi]&&T.lines[bi].items[ii];
      if(!it.pid) return;
      if(li ? !(li.unitSell>0) : effRate(it)===0){
        var p=gPr(it.pid),br=gB(it.bid);
        out.push((b.name||'BOM')+': '+(p?p.n:it.pid)+(br?' ('+br.n+')':''));
      }
    });
  });
  return out;
}
/* BOM template item -> editor item. Only a FIXED template rate becomes the override (cr); every other item starts at today's
   matrix price (rate), or at the template's older stored rate when the matrix has no price for it. */
function itemFromTmpl(i){
  var tr=(i.rate!==null&&i.rate!==undefined&&i.rate!==''&&!isNaN(+i.rate)&&+i.rate>0)?+i.rate:0;
  var fixed=!!(tr&&i.fixedRate===true), m=gP(i.bid,i.pid);
  return {id:uid(),pid:i.pid,bid:i.bid,qty:i.qty,cr:fixed?tr:null,rate:m>0?m:(fixed?m:tr),mr:numOr(i.mr,null),note:i.note||'',variant:i.variant||''};
}
/* quote item -> template item: a hand-typed rate (cr) becomes a FIXED template rate (rate + fixedRate), plus the item markup (`mr`) and the note */
function tmplItemFromQuoteItem(it){
  var o={pid:it.pid,bid:it.bid,qty:it.qty};
  if(it.cr!==null&&it.cr!==undefined&&it.cr!==''&&!isNaN(+it.cr)&&+it.cr>0){o.rate=+it.cr;o.fixedRate=true;}
  if(it.mr!==null&&it.mr!==undefined&&it.mr!==''&&!isNaN(+it.mr))o.mr=+it.mr;
  if(it.note)o.note=it.note;
  if(it.variant)o.variant=it.variant;
  return o;
}
/* Explicit "Refresh prices": re-read the price matrix into every row. Rows with a hand-typed / fixed rate (cr) keep it unless the
   user ticks "clear" in the one dialog. Nothing happens (and nothing is marked changed) when there is nothing to change. */
function _refreshPlan(clearOverrides){
  var plan={rows:0,changed:0,cleared:0,kept:0,noPrice:0,changes:[]};
  (BLD.boms||[]).forEach(function(b){(b.items||[]).forEach(function(it){
    plan.rows++;
    var hasCr=it.cr!==null&&it.cr!==undefined&&it.cr!==''&&!isNaN(+it.cr);
    var np=gP(it.bid,it.pid), newCr=it.cr, newRate=it.rate;
    if(hasCr){
      /* a hand-typed / fixed rate stays unless the user asked to clear it AND the matrix has a price to fall back on */
      if(!clearOverrides||!(np>0)){ plan.kept++; if(clearOverrides) plan.noPrice++; return; }
      newCr=null; newRate=np; plan.cleared++;
    } else {
      if(!(np>0)){ plan.noPrice++; return; }     // the matrix has no price: the row keeps the rate it has
      newRate=np;
    }
    var before=effRate(it), after=newCr!==null&&newCr!==undefined?Math.max(0,+newCr):Math.max(0,+newRate||0);
    if(after!==before) plan.changed++;
    if(after!==before||newRate!==it.rate||newCr!==it.cr) plan.changes.push({it:it,cr:newCr,rate:newRate});
  });});
  return plan;
}
function refreshPrices(){
  if(!BLD||!BLD.boms||!BLD.boms.length) return;
  var ov=0; BLD.boms.forEach(function(b){(b.items||[]).forEach(function(it){if(it.cr!==null&&it.cr!==undefined&&it.cr!==''&&!isNaN(+it.cr))ov++;});});
  openDlg('Refresh prices',
    '<div class="alert alert-info">Re-read every rate from the current prices. This can change the quote total; you can undo it with Ctrl+Z.</div>'+
    (ov?'<label style="display:flex;gap:8px;align-items:flex-start;margin-top:12px"><input type="checkbox" class="form-check-input" id="rp-clear" style="margin-top:3px"><span><b>Also clear the '+Safe.num(ov)+' hand-typed or fixed rate'+(ov===1?'':'s')+'</b> and use the matrix price for those rows too.<br><span class="tx-xs tx-m">Left unticked, those rows keep their rate.</span></span></label>'
       :'<div class="tx-sm tx-m" style="margin-top:10px">No row has a hand-typed rate.</div>'),
    function(){ var c=document.getElementById('rp-clear'); var clr=!!(c&&c.checked); closeMo(); applyRefreshPrices(clr); },
    {ok:'Refresh prices',width:'460px',tall:false});
}
function applyRefreshPrices(clearOverrides){
  if(!BLD||!BLD.boms||!BLD.boms.length) return;
  var plan=_refreshPlan(!!clearOverrides);
  if(!plan.changes.length){
    toast('Nothing changed: all '+plan.rows+' row'+(plan.rows===1?'':'s')+' already match Product Manager'+(plan.kept?' ('+plan.kept+' hand-typed rate'+(plan.kept===1?'':'s')+' kept)':'')+'.',5000,'info');
    return;
  }
  var costBefore=calcQuoteTotals(BLD).cost;
  bldSnap('Refresh prices');
  plan.changes.forEach(function(c){c.it.cr=c.cr;c.it.rate=c.rate;});
  if (_serverMode() && _canViewCost()) BLD._reprice = true;      // saved with the "re-price" action: the server re-reads the matrix for the rows without a hand-typed rate
  var gstNote='';
  if (_serverMode() && _canViewCost() && BLD._origId!==undefined && BLD._origId!==null) {   // the server takes the CURRENT company GST rate on a re-price: the screen must show the same rate before the save (QA-2: screen 8,704 at 18 %, saved 8,261 at 12 %)
    var _cg=coGstRate();
    if(+BLD.gstRate!==+_cg){ gstNote=' GST rate '+BLD.gstRate+'% → '+_cg+'% (current company rate).'; BLD.gstRate=_cg; }
  }
  var costAfter=calcQuoteTotals(BLD).cost;
  go('build');
  var parts=[plan.changed+' row'+(plan.changed===1?' now uses':'s now use')+' a different price (cost ₹'+fmtm(costBefore)+' → ₹'+fmtm(costAfter)+')'];
  if(plan.cleared) parts.push(plan.cleared+' hand-typed rate'+(plan.cleared===1?'':'s')+' cleared');
  if(plan.kept) parts.push(plan.kept+' hand-typed rate'+(plan.kept===1?'':'s')+' kept');
  if(plan.noPrice) parts.push(plan.noPrice+' row'+(plan.noPrice===1?' has':'s have')+' no matrix price and '+(plan.noPrice===1?'was':'were')+' left as '+(plan.noPrice===1?'it was':'they were'));
  toast('Prices refreshed: '+parts.join('; ')+'.'+gstNote+' Save to keep.',9000,plan.changed?'success':'info');
}
function bomTabsHtml(){
  return BLD.boms.map(function(b,i){
    var cost=bomCostOf(b);
    var isAct=i===BLD.activeBom;
    return '<div class="bom-tab'+(isAct?' on':'')+'" role="presentation" data-bom-idx="'+i+'">'+
      (isAct?'<input class="bom-name-in" aria-label="BOM name" title="'+esc(b.name)+'" value="'+esc(b.name)+'" oninput="renameBOM('+i+',this.value);this.title=this.value">':'')+
      '<button type="button" class="bom-tab-btn'+(isAct&&!_userCan('view_cost')?' mq-sr':'')+'" role="tab" aria-selected="'+(isAct?'true':'false')+'" tabindex="'+(isAct?'0':'-1')+'" onclick="switchBOM('+i+')">'+
        '<span class="bom-tab-name'+(isAct?' mq-sr':'')+'">'+esc(b.name)+'</span>'+(_userCan('view_cost')?'<span class="mono bom-tab-cost">\u20b9'+fmtm(cost)+'</span>':'')+
      '</button>'+
      (BLD.boms.length>1?'<button type="button" class="bom-tab-x" aria-label="Remove BOM" title="Remove BOM" onclick="removeBOM('+i+')">'+svgIcon('x',14)+'</button>':'')+
    '</div>';
  }).join('')+
  '<button type="button" class="bom-tab-add" onclick="addBOM()">'+svgIcon('plus',14)+' Add BOM</button>';
}

/* ═══════════════════════════════════════════════════════════
   STEP 1: TEMPLATE SELECTION (MULTI-SELECT)
═══════════════════════════════════════════════════════════ */
/* ─── BOM COST BREAKDOWN ─────────────────────────────────── */
function bomCostBreakdown(bomOrTmpl, marginPct) {
  // Works for both DB.boms template and BLD.boms[i] entry. INTERNAL view: shows cost and markup.
  // Numbers come from computeTotals (one box), the same function as every other screen.
  if (!_userCan('view_cost')) return '<div class="tx-c tx-m p4">Cost details are visible to admin and manager only.</div>';
  var items = bomOrTmpl.items || [];
  var mk = (marginPct !== undefined && marginPct !== null) ? marginPct : BLD.margin;
  if (items.length === 0) return '<div class="tx-c tx-m p4">No components</div>';
  var isTmpl = !!bomOrTmpl.cat && !bomOrTmpl.name;   // template items carry an optional `rate` override only
  var T = computeTotals([{ qty: 1, items: items.map(function (it) {
    return { qty: it.qty, rate: isTmpl ? tmplRate(it) : effRate(it), markup: numOr(it.mr, undefined) };
  }) }], { defaultMarkup: numOr(mk, coMarkupDefault()) });
  var L = T.lines[0];

  var rows = items.map(function(it, i) {
    var p = gPr(it.pid), b = gB(it.bid), li = L.items[i];
    return '<tr>' +
      '<td class="tx-c tx-m tx-xs">'+(i+1)+'</td>'+
      '<td>' +
        '<div class="fw6">'+(p?esc(p.n):esc(it.pid))+'</div>'+
        (StoreUtils.lineSpec(p,it.variant)?'<div class="tx-xs tx-m">'+esc(StoreUtils.lineSpec(p,it.variant))+'</div>':'')+
      '</td>'+
      '<td class="tx-sm tx-m">'+(b?esc(b.n):esc(it.bid))+'</td>'+
      '<td class="tx-c fw6">'+esc(String(it.qty))+'</td>'+
      '<td class="mono tx-r tx-m">\u20b9'+fmtm(li.unitCost)+'</td>'+
      '<td class="mono tx-r fw6">\u20b9'+fmtm(li.cost)+'</td>'+
      '<td class="tx-c text-primary">'+Safe.num(li.markup,0)+'%</td>'+
      '<td class="mono tx-r fw6 text-success">\u20b9'+fmtm(li.amount)+'</td>'+
    '</tr>';
  }).join('');

  var totalCost = L.unitCost, totalSell = L.unitSell;
  var mkPct = totalCost > 0 ? Math.round((totalSell - totalCost) / totalCost * 1000) / 10 : 0;

  return '<div class="tbl-x">'+
    '<table class="dlg-tbl">'+
      '<thead><tr>'+
        '<th scope="col" class="tx-c w28">#</th>'+
        '<th scope="col">Component</th>'+
        '<th scope="col" class="w90">Brand</th>'+
        '<th scope="col" class="tx-c w40">Qty</th>'+
        '<th scope="col" class="tx-r w80">Cost rate \u20b9</th>'+
        '<th scope="col" class="tx-r w90">Cost \u20b9</th>'+
        '<th scope="col" class="tx-c w55 text-primary">Margin%</th>'+
        '<th scope="col" class="tx-r w90 text-success">Sell \u20b9</th>'+
      '</tr></thead>'+
      '<tbody>'+rows+'</tbody>'+
      '<tfoot>'+
        '<tr class="dlg-tot">'+
          '<td colspan="4">TOTAL (1 box)</td>'+
          '<td class="tx-r tx-xs tx-m">'+items.length+(items.length===1?' item':' items')+'</td>'+
          '<td class="mono tx-r">\u20b9'+fmtm(totalCost)+'</td>'+
          '<td class="tx-c text-primary">'+mkPct+'%</td>'+
          '<td class="mono tx-r text-success">\u20b9'+fmtm(totalSell)+'</td>'+
        '</tr>'+
      '</tfoot>'+
    '</table>'+
  '</div>';
}

function showBomBreakdown(tmplId) {
  var t = gBom(tmplId); if (!t) return;
  if (!_userCan('view_cost')) { toast('Cost details are visible to admin and manager only', 'warning'); return; }
  openMo(
    'Cost breakdown \u2014 '+t.n,   // dialog title is set with textContent: no esc() here
    '<div class="tx-sm tx-m mb3">'+esc(t.specs)+'</div>'+
    bomCostBreakdown(t, BLD.margin),
    null
  );
  setTimeout(function(){setMoSize('lg');},30);
}

function showBomBreakdownForQuote(bomIdx) {
  var bom = BLD.boms[bomIdx]; if (!bom) return;
  if (!_userCan('view_cost')) { toast('Cost details are visible to admin and manager only', 'warning'); return; }
  var mgn = (bom.margin!==null&&bom.margin!==undefined) ? bom.margin : BLD.margin;
  openMo(
    'Cost breakdown \u2014 '+bom.name,   // dialog title is set with textContent: no esc() here
    bomCostBreakdown(bom, mgn),
    null
  );
  setTimeout(function(){setMoSize('lg');},30);
}

/* ── Wizard customer picker ──────────────────────────────────────────
   BLD.customerId (string id) is set when the typed name is exactly one existing customer, and cleared as soon as the name
   no longer matches that customer. saveQuote (js/app.js, Masters) persists it with the quote. */
function _custKey(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function _custActive() { return (typeof DB !== 'undefined' && Array.isArray(DB.customers) ? DB.customers : []).filter(function(c){ return c && !c.archived && c.name; }); }
function _custMatches(name) { var k = _custKey(name); return k ? _custActive().filter(function(c){ return _custKey(c.name) === k; }) : []; }
function _custLinkText() {
  if (BLD.customerId != null && BLD.customerId !== '') return '';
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
function custTyped(el) { BLD.customer = el.value; _custSyncLink(); ['b-cust', 's1-cust'].forEach(function (id) { var o = document.getElementById(id); if (o && o !== el) o.value = BLD.customer; }); autoSaveSchedule(); }
function custPickerHTML() {
  var opts = _custActive().slice(0, 500).map(function(c){
    var lbl = [c.firm, c.city].filter(Boolean).join(' - ');
    return '<option value="' + esc(c.name) + '"' + (lbl ? ' label="' + esc(lbl) + '"' : '') + '></option>';
  }).join('');
  return '<div class="o_card mb3 s1-start">' + '<div class="s1-start-cust">'
    + '<label class="form-label mb2" for="s1-cust">Customer</label>'
    + '<div class="flex ic g2">'
      + '<input id="s1-cust" list="s1-cust-dl" autocomplete="off" maxlength="200" placeholder="Type or choose a customer" value="' + esc(BLD.customer) + '" oninput="custTyped(this)" style="flex:1">'
      + '<datalist id="s1-cust-dl">' + opts + '</datalist>'
      + '<button type="button" class="btn btn-secondary" onclick="custNewFromWizard()">'+svgIcon('plus',15)+'<span>New customer</span></button>'
    + '</div>'
    + '<div class="tx-xs tx-m mt2 s1-cust-link" id="s1-cust-link" aria-live="polite">' + esc(_custLinkText()) + '</div>'
    + '</div>'
    + '</div>';
}

/* One margin for the whole quote: setting it here also removes any older per-box margin, so every box follows it. */
function setQuoteMargin(val) {
  bldSnapDebounced('Set margin');
  var blank = (val === '' || val === null || val === undefined || isNaN(+val));
  if (blank) {                                             // empty or not a number: the margin stays as it was, and the box and the message say so
    var keep = +BLD.margin || 0, kb = document.getElementById('s1-margin'); if (kb) kb.value = keep;
    toast('Margin must be from 0 to 100%. The margin was not changed.', 'warning'); return;
  }
  var n = Math.max(0, Math.min(100, +val));
  if (n !== +val) toast('Margin must be from 0 to 100%. It was set to ' + n + '%.', 'warning');
  else if (round2(n) !== n) { toast('Margin rounded to ' + round2(n) + '%.', 'info'); n = round2(n); }
  if (_serverMode()) n = round2(n);
  BLD.margin = n;
  (BLD.boms || []).forEach(function (b) { b.margin = null; });
  var el = document.getElementById('s1-margin'); if (el && +el.value !== n) el.value = n;
  updSum(); autoSaveSchedule();
}
/* "Change" edits right where it is shown: no window, no jump (owner 2026-12-07). Nothing is editable until Change is pressed. */
var _ie = null;
function ieCancel() {
  var e = _ie; _ie = null;
  if (e && e.box.isConnected !== false) e.box.innerHTML = Safe.raw(e.old);
}
function ieOpen(boxId, label, value, save) {
  ieCancel();
  var box = document.getElementById(boxId); if (!box) return;
  _ie = { box: box, old: box.innerHTML, save: save };
  box.innerHTML = Safe.raw('<span class="ie"><input type="number" id="ie-in" min="0" step="any" value="' + Safe.attr(value) + '" aria-label="' + Safe.attr(label) + '" onkeydown="ieKey(event)" onclick="event.stopPropagation()">'
    + '<button type="button" class="btn btn-primary btn-sm" onclick="ieSave()" aria-label="Save" title="Save (Enter)">' + svgIcon('check', 14) + '</button>'
    + '<button type="button" class="btn btn-secondary btn-sm" onclick="ieCancel()" aria-label="Cancel" title="Cancel (Esc)">' + svgIcon('x', 14) + '</button></span>');
  var i = document.getElementById('ie-in'); if (i && i.focus) { i.focus(); if (i.select) i.select(); }
}
function ieSave() {
  var i = document.getElementById('ie-in'); if (!_ie || !i) return;
  var val = String(i.value).trim(), save = _ie.save;
  ieCancel();
  save(val);
}
function ieKey(e) {
  if (e.key === 'Enter') { e.preventDefault(); ieSave(); }
  else if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    var host = _ie && _ie.box; ieCancel();
    var back = host && host.querySelector('button, a[href]'); if (back && back.focus) back.focus();      // the Change button is back: the cursor goes there, not to the page
  }
}
function _rebuildHere() {
  var c = document.getElementById('cnt'), y = c ? c.scrollTop : 0;
  var _a = document.activeElement, inCust = !!(_a && _a.closest && _a.closest('#cust-box'));      // Done / Enter in the customer box
  go('build');
  c = document.getElementById('cnt'); if (c) c.scrollTop = y;
  if (inCust) { var cb = document.querySelector('#cust-box button'); if (cb && cb.focus) cb.focus(); }      // back on its Change button, not the top of the page
}
function marginEdit(sfx) {
  ieOpen('mg-box' + (sfx || ''), 'Margin % (on cost)', numOr(BLD.margin, 0), function (val) {
    if (val === '' || +val === +BLD.margin) return;
    setQuoteMargin(val); _rebuildHere();
  });
}
/* Sell price of one row: stored as that row's own margin on its cost (the server prices a row from cost x margin). */
function sellEdit(id) {
  var bs = calcAllBoms().bomSummaries[BLD.activeBom], r = bs && bs.rows.filter(function (x) { return x.id === id; })[0];
  if (!r) return;
  if (!(r.rate > 0) || !(+r.qty > 0)) { toast('Enter the cost rate and quantity first, then the sell price', 'warning'); return; }
  ieOpen('bsbox' + id, 'Sell price of this row', round2(r.sell), function (val) { setRowSell(id, val); });
}
function setRowSell(id, val) {
  var it = (activeBOM().items || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
  if (val === '' || val === null || !isFinite(+val)) return;
  var rate = effRate(it), qty = +it.qty;
  if (!(rate > 0) || !(qty > 0)) return;
  var mk = round2((+val / qty / rate - 1) * 100);
  if (mk < 0) { toast('The sell price cannot be below the cost (\u20b9' + fmtm(rate * qty) + ')', 'warning'); return; }
  if (mk > 1000) { toast('That sell price is more than 1000% above the cost', 'warning'); return; }
  bldSnap('Set sell price');
  it.mr = mk; delete it.mrClear;
  autoSaveSchedule(); _rebuildHere();
  var bs = calcAllBoms().bomSummaries[BLD.activeBom], r = bs && bs.rows.filter(function (x) { return x.id === id; })[0];
  if (r && Math.abs(r.sell - +val) >= 0.005) toast('Nearest possible sell price: \u20b9' + fmtm(r.sell), 'info');
}
function resetRowSell(id) {
  var it = (activeBOM().items || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
  bldSnap('Reset sell price');
  it.mr = null; it.mrClear = true;
  autoSaveSchedule(); _rebuildHere();
}
/* margin of one row, typed straight into the table; empty = back to the quote margin */
function onRowMargin(id, val) {
  var it = (activeBOM().items || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
  var raw = String(val === null || val === undefined ? '' : val).trim();
  if (raw === '') { resetRowSell(id); toast('Row margin cleared: it follows the quote margin.', 'info'); return; }
  var mk = round2(+raw);
  if (!isFinite(mk) || mk < 0 || mk > 1000) { toast('Row margin must be from 0 to 1000%. The margin was not changed.', 'warning'); _rebuildHere(); return; }
  if (it.mr === mk) return;
  bldSnap('Set row margin');
  it.mr = mk; delete it.mrClear;
  autoSaveSchedule(); _rebuildHere();
}
function sellCellHtml(r) {
  var id = Safe.num(r.id, 0), own = r.mr !== null && r.mr !== undefined;
  var txt = '<span id="bsell' + id + '">\u20b9' + fmtm(r.sell) + '</span>';
  return '<span class="sell-box" id="bsbox' + id + '">' + txt
    + '<button type="button" class="link-btn sell-btn" onclick="sellEdit(' + id + ')" title="Change sell price" aria-label="Change sell price">' + svgIcon('edit', 14) + '</button>'
    + (own ? '<button type="button" class="link-btn sell-btn" onclick="resetRowSell(' + id + ')" title="Back to the quote margin" aria-label="Back to the quote margin">' + svgIcon('refresh', 13) + '</button>' : '')
    + '</span>';
}
/* Step 2 customer: a search box straight away (pick a name, or New for a new customer) */
/* the margin as shown beside the totals: read only until "Change" is pressed */
function marginLine(sfx) {      /* sfx: the second copy on the same page (Pricing section) needs its own ids */
  sfx = sfx || '';
  var own = (BLD.boms || []).some(function (b) { return numOr(b.margin, null) !== null || (b.items || []).some(function (it) { return numOr(it.mr, null) !== null; }); });
  return '<div class="mg-line"><span class="tx-m">Margin % (on cost)</span><span id="mg-box' + sfx + '"><b id="mg-val' + sfx + '">' + Safe.num(_quoteMgnShown(calcAllBoms()), 0) + '%</b> ' + (own ? '<span class="tx-xs tx-m" title="Average: BOMs or products have different margins">avg</span> ' : '')
    + '<button type="button" class="btn btn-secondary btn-sm" data-s="' + sfx + '" onclick="marginEdit(this.dataset.s)">Change</button></span></div>'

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
    var _r = origGo('build');
    var _fb = document.querySelector('#cnt button[onclick="custNewFromWizard()"], #cust-box button'); if (_fb && _fb.focus) _fb.focus();      // the page was drawn again: keyboard back on the customer control
    return _r;
  };
  openAddCustomer();
  var typed = String(BLD.customer || '').trim(), nm = document.getElementById('c-name');
  if (nm && typed && !nm.value && !_custActive().some(function(c){ return String(c.name || '').toLowerCase() === typed.toLowerCase(); })) nm.value = typed;   // a name typed in the estimate is not typed twice
}

/* New Quote, step 1: card or list view (remembered on this device); two rows are shown until "View more" */
var S1_FEW={card:6,list:5};
var _s1More={}, _s1ViewNow='';
function s1View(){ if(!_s1ViewNow){ try{_s1ViewNow=localStorage.getItem('be_s1_view')||'card';}catch(e){_s1ViewNow='card';} } return _s1ViewNow==='list'?'list':'card'; }
function s1SetView(v){ _s1ViewNow=v==='list'?'list':'card'; try{localStorage.setItem('be_s1_view',_s1ViewNow);}catch(e){} go('build'); }
function s1More(k){ _s1More[k]=!_s1More[k]; go('build'); }
/* Kits and BOMs on step 1 open and close; BOMs start open, kits closed. Searching opens them. The state stays through redraws. */
var _s1Open={kits:false,boms:true};
function s1Toggle(k){
  var b=document.querySelector('.s1-tog[data-k="'+k+'"]'), sec=document.querySelector('.s1-sec[data-sec="'+k+'"]'); if(!b||!sec) return;
  var open=sec.hidden; _s1Open[k]=open; sec.hidden=!open; b.setAttribute('aria-expanded',String(open));
  if(k==='boms'&&typeof BomFilters!=='undefined') BomFilters.sectionShown(open);
}
/* the whole header line opens and closes its section, not only the title */
if(typeof document!=='undefined'&&document.addEventListener) document.addEventListener('click',function(e){
  var t=e.target; if(!t||!t.closest) return;
  if(t.closest('button, a, input, select, label, .s1-search, .s1-views')) return;
  var kit=t.closest('.s1-kit'); if(kit&&!t.closest('.s1-kit-boms')&&typeof s1KitToggle==='function'){ s1KitToggle(kit.getAttribute('data-kit')); return; }
  var h=t.closest('.s1-bom-head, .s1-kit-head'); if(!h) return;
  var b=h.querySelector('.s1-tog'); if(b) s1Toggle(b.getAttribute('data-k'));
});
function _s1TogHtml(k,title,open){ return '<h3 class="sh-title"><button type="button" class="s1-tog" data-k="'+k+'" aria-expanded="'+(open?'true':'false')+'" onclick="s1Toggle(this.dataset.k)">'+svgIcon('chevron',14)+'<span>'+title+'</span></button></h3>'; }
function _s1MoreBtn(k,total){ var few=S1_FEW[s1View()]; if(total<=few)return ''; return '<button type="button" class="btn btn-secondary btn-sm s1-more" data-k="'+k+'" onclick="s1More(this.dataset.k)">'+(_s1More[k]?'View less':'View more ('+(total-few)+')')+'</button>'; }
function _s1ViewBtns(){ var v=s1View(); return '<span class="s1-views" role="group" aria-label="View">'+[['card','Cards'],['list','List']].map(function(o){ return '<button type="button" class="btn btn-secondary btn-sm" data-v="'+o[0]+'" aria-pressed="'+(v===o[0])+'" onclick="s1SetView(this.dataset.v)">'+o[1]+'</button>'; }).join('')+'</span>'; }
function rStep1(){
  var _tQ=(typeof tmplSearch!=='undefined'&&tmplSearch)?tmplSearch.toLowerCase():'';
  var _btag2=(typeof _bomTagFilter!=='undefined'&&_bomTagFilter)?_bomTagFilter.toLowerCase():'';
  var _btags=_fl(_btag2);
  var _pool=DB.boms.filter(function(t){
    if(t._active===false)return false;                  // hidden in the BOM Manager list (bulk Hide): not offered here
    if(_btags.length&&!(t.tags&&t.tags.some(function(tg){return _btags.some(function(g){return tg.indexOf(g)>=0;});})))return false;
    return true;
  });
  var _found=_tQ?SearchMatch.boms(_tQ,_pool,DB):{exact:_pool,related:[]};     // searching: best match first, then "Related"
  var _bf=(typeof BomFilters!=='undefined'&&DB.boms.length)?BomFilters.view(_pool,_found.exact.concat(_found.related),DB,_userCan('view_cost')?tmplCost:null):null;   // side filters (js/bom-filters.js)
  var _bfOn=!!(_bf&&_bf.active);
  var _boms=_bfOn?_found.exact.filter(_bf.match):_found.exact;
  var _related=_bfOn?_found.related.filter(_bf.match):_found.related;
  var cats=[]; _boms.forEach(function(b){if(cats.indexOf(b.cat)<0)cats.push(b.cat);});
  var addedIds=BLD.boms.filter(function(b){return b.tmplId;}).map(function(b){return b.tmplId;});

  var _bomOpen=!!(_s1Open.boms||_tQ||_btag2||_bfOn||!DB.boms.length);
  var kitsHtml=(typeof kitsStep1Html==='function')?kitsStep1Html():'';
  var tools='<span class="s1-search">'+svgIcon('search',15)+'<input placeholder="Search BOMs or kits..." aria-label="Search templates" value="'+esc(_tQ?tmplSearch:'')+'" '+
    'id="tmpl-search" autocomplete="off" oninput="tmplSearch=this.value;_osbDefer(this,function(){go(\'build\')})" '+
    'onkeydown="if(event.key===\'Escape\'){tmplSearch=\'\';this.value=\'\';go(\'build\')}"></span>'+
    _s1ViewBtns()+
    (_bf?BomFilters.buttonHtml(_bomOpen):'');
  var tmplSBar=kitsHtml?'<div class="flex ic g2 mb2 wrap">'+tools+'</div>':'';   // with kits the search serves both lists, so it stays above them
  var bomHead='<div class="flex ic g2 mb2 wrap s1-bom-head">'+_s1TogHtml('boms','BOMs',_bomOpen)+
    (_userCan('edit_masters')?'<button type="button" class="btn btn-secondary btn-sm" onclick="openBomBuilder(null)">'+svgIcon('plus',15)+'<span>New BOM</span></button>':'')+
    '<span class="tx-xs tx-m">'+_boms.length+' BOM'+(_boms.length!==1?'s':'')+'</span>'+(kitsHtml?'':tools)+'</div>';

  var _vc=s1View()==='list'?' tc-list':'';
  var _few=!_s1More.boms&&!_tQ&&!_btag2&&!_bfOn&&_boms.length>S1_FEW[s1View()];    // two rows until "View more"
  var _card=function(t){
    var cost=tmplCost(t);
    var _mp=_ratesHidden()?0:t.items.filter(function(i){return !tmplRate(i);}).length;
    var already=addedIds.indexOf(t.id)>=0;
    var bg=already?'var(--Tlt)':'var(--s1)';
    var bdr=already?'var(--T)':'var(--bdr)';
    var col=already?'var(--T)':'var(--Adk)';
    var addTxt=already?'Add another copy of '+t.n:'Add '+t.n+' to quote';
    return '<div class="tc'+(already?' tc-added':'')+'">'+
      '<div class="tc-img">'+(t.img?'<img src="'+esc(t.img)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'</div>'+   // cover image; without one the box stays empty, same size
      '<div class="tc-cat">'+esc(t.cat)+(_mp?' <span class="badge badge-danger badge-sm">'+_mp+' unpriced</span>':'')+'</div>'+
      '<div class="tc-name" title="'+esc(t.n)+'">'+esc(t.n)+'</div>'+
      '<div class="tc-spec">'+esc(t.specs)+'</div>'+
      '<div class="tc-foot">'+
      (_userCan('view_cost')?'<div class="tc-cost">\u20b9'+fmtm(cost)+' <span class="tc-cost-l">cost</span></div>':'')+
      '<div class="tc-actions">'+
        '<button type="button" class="tc-btn-add'+(already?' tc-btn-added':'')+' btn btn-secondary" onclick="s1AddBom(this.dataset.id)" data-id="'+esc(t.id)+'" title="'+esc(addTxt)+'" aria-label="'+esc(addTxt)+'">'+svgIcon('cartplus')+'</button>'+
        '<button type="button" class="tc-btn-prev btn btn-secondary" onclick="s1Preview(this.dataset.id)" data-id="'+esc(t.id)+'" title="'+esc('Preview '+t.n)+'" aria-label="'+esc('Preview '+t.n)+'">'+svgIcon('eye')+'</button>'+
        (_userCan('view_cost')?'<button type="button" class="tc-btn-cost btn btn-secondary" onclick="showBomBreakdown(this.dataset.id)" data-id="'+esc(t.id)+'" title="'+esc('Cost breakdown of '+t.n)+'" aria-label="'+esc('Cost breakdown of '+t.n)+'">'+svgIcon('rupee')+'</button>':'')+
      '</div>'+
      '</div>'+
    '</div>';
  };
  var noMatch=(_tQ||_bfOn)&&!_boms.length;
  var allHidden=!_tQ&&!_btag2&&!_boms.length&&DB.boms.length>0&&DB.boms.every(function(t){return t._active===false;});
  var noneYet=!DB.boms.length;                          // a new company: nothing to pick from yet, so say what to do
  var cardsHtml=noneYet?
    '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">No BOMs yet</div>'+
    (_userCan('edit_masters')?'<div class="o_nocontent_help">Add a BOM in BOM Manager.</div><div class="flex g2 jc mt3"><button type="button" class="btn btn-secondary" onclick="openBomTemplates()">Open BOM Manager</button></div>':'<div class="o_nocontent_help">Ask an administrator or a manager to add them.</div>')+'</div>':
    allHidden?
    '<div class="o_card"><div class="fw6">All BOMs are hidden.</div><div class="tx-sm tx-m mt1">Show them again in BOM Manager.</div>'+
    (_userCan('edit_masters')?'<button class="btn btn-secondary mt3" onclick="openBomTemplates()">Open BOM Manager</button>':'')+'</div>':
    noMatch?
    '<div class="o_card mb3"><div class="fw6">No BOMs match '+(_tQ?'“'+esc(_tQ)+'”':'these filters')+'</div>'+
    '<button class="btn btn-secondary mt3" onclick="'+(_tQ?'tmplSearch=\'\';go(\'build\')':'BomFilters.clearAll()')+'">Clear</button></div>':
    _tQ?
    '<div class="mb3"><div class="tc-grid'+_vc+'">'+_boms.map(_card).join('')+'</div></div>':
    _few?
    '<div class="mb3"><div class="tc-grid'+_vc+'">'+_boms.slice(0,S1_FEW[s1View()]).map(_card).join('')+'</div></div>':
    !_vc?   // cards: one grid, the types still together, so every card has the same size and lines up
    '<div class="mb3"><div class="tc-grid">'+cats.map(function(cat){return _boms.filter(function(b){return b.cat===cat;}).map(_card).join('');}).join('')+'</div></div>':
    cats.map(function(cat){
    var cb=_boms.filter(function(b){return b.cat===cat;});
    return '<div class="mb3">'+
      '<div class="flex ic g2 mb2">'+catTag(cat)+(cats.length>1?'<span class="tx-xs tx-m">'+cb.length+' BOM'+(cb.length===1?'':'s')+'</span>':'')+'</div>'+
      '<div class="tc-grid'+_vc+'">'+cb.map(_card).join('')+'</div></div>';
  }).join('');
  if(!noneYet&&!allHidden&&!noMatch&&!_tQ&&!_btag2&&!_bfOn) cardsHtml+=_s1MoreBtn('boms',_boms.length);
  if(_related.length) cardsHtml+='<div class="mb3 s1-related"><h4 class="srch-rel-h">Related</h4><div class="tc-grid'+_vc+'">'+_related.map(_card).join('')+'</div></div>';
  if(_bf&&!allHidden) cardsHtml='<div class="bf-wrap">'+_bf.html+'<div class="bf-results">'+cardsHtml+'</div></div>';

  var addedListHtml='<div class="o_card mb3">'+
    '<div class="flex ic jb mb2">'+
      '<div class="form-label ad-lbl">ADDED TO QUOTE</div>'+
      '<span class="badge badge-primary ad-cnt">'+BLD.boms.length+'</span>'+
    '</div>'+
    '<div class="ad-list">'+
    BLD.boms.map(function(b,i){
      return '<div class="ad-row">'+
        '<span class="ad-num">'+(i+1)+'</span>'+
        '<textarea class="ad-name" rows="1" aria-label="BOM name" title="'+esc(b.name)+'" onkeydown="if(event.key===\'Enter\')event.preventDefault()" oninput="renameBOM('+i+',this.value);this.title=this.value">'+esc(b.name)+'</textarea>'+
        '<span class="ad-meta">'+(b.items||[]).length+((b.items||[]).length===1?' item':' items')+'</span>'+
        '<span class="ad-sep">Qty</span>'+
        '<input type="number" class="ad-in ad-qty" value="'+(Safe.num(b.qty,1)||1)+'" min="1" title="Qty of boxes" onchange="setBomQty('+i+',+this.value)">'+
        '<button type="button" class="ad-del" aria-label="Remove this BOM" title="Remove this BOM" onclick="removeBOM('+i+')">'+svgIcon('trash',15)+'</button>'+
      '</div>';
    }).join('')+
    '</div>'+
    '<div class="ad-actions">'+
      '<button type="button" onclick="'+(BLD.boms.length?'':'addBOM();')+'BLD.step=2;go(\'build\')" class="btn '+(BLD.step>=4?'btn-secondary':'btn-primary')+' grow">'+(BLD.boms.length>0?'Configure BOM':'Add empty BOM')+'</button>'+
      (BLD.boms.length?'<button type="button" onclick="addEmptyBOM()" class="btn btn-secondary">'+svgIcon('plus',15)+'<span>Add empty BOM</span></button>':'')+
    '</div>'+
  '</div>';

  return '<div class="s1-grid">'+
    '<div>'+
      custPickerHTML()+
      tmplSBar+
      kitsHtml+
      '<div class="o_card s1-box mb3">'+bomHead+
      '<div class="s1-sec" data-sec="boms"'+(_bomOpen?'':' hidden')+'>'+cardsHtml+'</div></div>'+
    '</div>'+
    '<div class="s1-side">'+addedListHtml+
    '</div>'+
  '</div>';
}

function s1AddBom(tmplId){
  var t=gBom(tmplId);if(!t)return;
  var existing=BLD.boms.findIndex(function(b){return b.tmplId===tmplId;});
  if(existing>=0){
    askConfirm('Already added. Add another copy?', {title:'Add template', okLabel:'Add another copy'}, function(){ _s1AddBomDo(t, tmplId); });
    return;
  }
  _s1AddBomDo(t, tmplId);
}
function _s1AddBomDo(t, tmplId){
  bldSnap('Add template');
  var entry=newBomEntry(t.n);
  entry.tmplId=tmplId;
  entry.specs=t.specs||'';
  entry.items=t.items.map(itemFromTmpl);
  BLD.boms.push(entry); if(typeof bomMarkSeen==='function') bomMarkSeen(entry);
  BLD.activeBom=BLD.boms.length-1;
  BLD.step=1; // Stay on select template to allow adding more
  go('build');
  toast(t.n+' added \u2014 '+BLD.boms.length+(BLD.boms.length===1?' BOM':' BOMs')+' in quote');
}

function s1Preview(tmplId){
  var t=gBom(tmplId);if(!t)return;
  var vc=_userCan('view_cost');
  var cost=tmplCost(t);
  var rows=t.items.map(function(it,idx){
    var p=gPr(it.pid),b=gB(it.bid),r=tmplRate(it);
    return '<tr>'+
      '<td class="tx-m tx-xs">'+(idx+1)+'</td>'+
      '<td class="fw6">'+(p?esc(p.n):esc(it.pid))+'</td>'+
      '<td class="tx-xs tx-m">'+esc(StoreUtils.lineSpec(p,it.variant))+'</td>'+
      '<td class="tx-sm">'+(b?esc(b.n):esc(it.bid))+'</td>'+
      '<td class="tx-c">'+esc(String(it.qty))+'</td>'+
      (vc?'<td class="mono tx-r'+(r===0?' text-danger':'')+'">'+(r===0?'\u2014':'\u20b9'+fmtm(r))+'</td>'+
      '<td class="mono tx-r fw6">\u20b9'+fmtm(round2(it.qty*r))+'</td>':'')+
    '</tr>';
  }).join('');
  openMo(t.n+' \u2014 Preview',   // title is set with textContent: no esc() here
    '<div class="tx-m tx-sm mb3">'+esc(t.specs)+'</div>'+
    '<div class="tbl-x"><table class="dlg-tbl">'+
    '<thead><tr>'+
      '<th scope="col">#</th><th scope="col">Component</th>'+
      '<th scope="col">Spec</th><th scope="col">Brand</th>'+
      '<th scope="col" class="tx-c">Qty</th>'+
      (vc?'<th scope="col" class="tx-r">Cost rate</th>'+
      '<th scope="col" class="tx-r">Total</th>':'')+
    '</tr></thead><tbody>'+rows+'</tbody>'+
    (vc?'<tfoot><tr class="dlg-tot">'+
      '<td colspan="6" class="tx-r">Total cost</td>'+
      '<td class="mono tx-r">\u20b9'+fmtm(cost)+'</td>'+
    '</tr></tfoot>':'')+'</table></div>',
    null);
}

/* ═══════════════════════════════════════════════════════════
   STEP 2: BOM EDITOR (MULTI-BOM)
═══════════════════════════════════════════════════════════ */
/* Quote No. box: local mode as before. Server mode: the server numbers the quote at the first save; admin / manager may type a number on a NEW quote; a saved number is fixed. */
function _qnoAttrs() {
  if (!_serverMode()) return '';
  var saved = BLD._origId !== undefined && BLD._origId !== null;
  if (saved || !_userCan('sales_admin')) return ' readonly placeholder="Auto" title="Auto: the number is given by the server when the quote is saved"';
  return ' placeholder="Auto" maxlength="40" title="Leave empty for the next number. A typed number never moves the counter."';
}
function focusZeroRate() {
  var el = Array.prototype.filter.call(document.querySelectorAll('input.bom-rate-in'), function (i) { return !(+i.value > 0); })[0];
  if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); }
}
function _bomStateBadge(miss, n) {
  return miss ? '<button type="button" class="badge badge-danger badge-btn" title="Go to the first row without a rate" onclick="focusZeroRate()">' + svgIcon('alert', 13) + ' ' + Safe.num(miss, 0) + ' missing</button>' : (n ? '<span class="badge badge-success">' + svgIcon('check', 13) + ' Ready</span>' : '');
}
/* name and description of a product, shown when the pointer rests on its field */
function _prodTitle(p){ var s=p?StoreUtils.lineSpec(p,''):''; return p?p.n+(s?' \u2014 '+s:''):''; }
function s2Row(id,label,cls,on,val){
  return '<div class="sum-row tx-sm'+(cls?' '+cls:'')+'" id="'+id+'"'+(on?'':' hidden')+'><span class="tx-m">'+label+'</span><span class="sum-v" id="'+id+'-v">'+val+'</span></div>';
}
function rStep2(rows, miss, cost, sell, gstAmt, final, fr, oth){
  if(!BLD.boms||!BLD.boms.length) return '';     // the section is not drawn until a BOM is in the quote (step 1 adds one)
  var ab=aB(), bom=activeBOM();
  var all=calcAllBoms()||{bomSummaries:[],totalCost:0,totalSell:0,unitCost:0,unitSell:0,fr:0,oth:0,gstAmt:0,final:0};
  // The editable table shows ONLY the active BOM (rows of other BOMs used to appear here and edits did nothing)
  var _allRows = rows;
  var _actSum = all.bomSummaries[BLD.activeBom] || all.bomSummaries[0];
  rows = _actSum ? _actSum.rows : [];
  miss = rows.filter(function(r){return r.pid&&r.rate===0;}).length;
  var bomMgn=(bom.margin!==null&&bom.margin!==undefined)?bom.margin:BLD.margin;
  var ro=(all.totals&&all.totals.roundOff)||0;
  var _bm=_bomMgnInfo(_actSum,bom);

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
    var pricedB=ab.filter(function(b){return _hasPrice(b.id,r.pid);});
    var otherB=ab.filter(function(b){return !_hasPrice(b.id,r.pid);});
    var _dBid=(r.bid&&!ab.some(function(b){return b.id===r.bid;}))?r.bid:null;var _dBOpt='';if(_dBid){var _dBObj=gB(_dBid);_dBOpt='<optgroup label="Disabled"><option value="'+esc(_dBid)+'" selected class="opt-dim">'+((_dBObj)?esc(_dBObj.n):esc(_dBid))+'</option></optgroup>';}var brandOpts=(r.bid?'':'<option value="" selected>Select brand</option>')+(pricedB.length?'<optgroup label="\Has price">'+pricedB.map(function(b){var pt=_brandPriceTxt(b.id,r.pid);return '<option value="'+esc(b.id)+'"'+(r.bid===b.id?' selected':'')+(String(b.n+pt).length>19?' data-long':'')+'>'+esc(b.n)+pt+'</option>';}).join('')+'</optgroup>':'')+
      (otherB.length?'<optgroup label="No price">'+otherB.map(function(b){return '<option value="'+esc(b.id)+'"'+(r.bid===b.id?' selected':'')+' class="opt-dim">'+esc(b.n)+'</option>';}).join('')+'</optgroup>':'');
    var _pv='value="'+esc(r.pid)+'"'; var prodOpts2=prodOptsStr.replace(_pv,function(){return _pv+' selected';});
    return '<tr id="btr'+Safe.num(r.id,0)+'">'+
      '<td class="bom-row-no">'+(i+1)+'</td>'+
      '<td><select class="bom-sel-prod" aria-label="Product, row '+(i+1)+'" title="'+esc(prod?_prodTitle(prod):(r.pid||'Select product'))+'" onchange="this.title=_prodTitle(gPr(this.value));onProd(this,'+Safe.num(r.id,0)+')">'+(r.pid?'':'<option value="" selected>Select product</option>')+prodOpts2+'</select>'+StoreUtils.variantPicker(prod,r.variant,'b',r.id,i+1,Safe.esc)+'</td>'+
      '<td><select id="bbr'+Safe.num(r.id,0)+'" aria-label="Brand, row '+(i+1)+'" onchange="onBrand('+Safe.num(r.id,0)+',this.value)" title="Brands with price set shown first">'+_dBOpt+brandOpts+'</select></td>'+
      '<td><input type="number" class="bom-qty-in" aria-label="Quantity, row '+(i+1)+'" min="0" step="'+Safe.attr(qtyStep(r.pid))+'" value="'+(r.qty===''?'':Safe.num(r.qty,0))+'" id="bqt'+Safe.num(r.id,0)+'" onchange="onQty('+Safe.num(r.id,0)+',this.value)"></td>'+
      (_userCan('view_cost')?'<td class="tx-r"><div class="flex ic g1 je">'+
        '<input type="number" min="0" step="0.01" value="'+(r.pid?Safe.num(r.rate,0):'')+'" id="brt'+Safe.num(r.id,0)+'" class="bom-rate-in tx-r'+(isC?' cr':'')+'" aria-label="Cost rate, row '+(i+1)+'" onchange="onRate('+Safe.num(r.id,0)+',+this.value)">'+
        (isC?'<button type="button" class="rate-reset link-btn" onclick="resetRate('+Safe.num(r.id,0)+')" title="Reset to Product Manager rate" aria-label="Reset the rate to Product Manager rate">'+svgIcon('refresh',13)+'</button>':'')+
      '</div></td>'+
      '<td class="tx-r"><input type="number" min="0" step="0.01" value="'+(r.pid?Safe.num(iMgn,0):'')+'" id="bmg'+Safe.num(r.id,0)+'" class="bom-mg-in tx-r'+(r.mr!==null&&r.mr!==undefined?' cr':'')+'" aria-label="Margin % of this row" title="Margin % on cost for this product. Empty = the quote margin." onchange="onRowMargin('+Safe.num(r.id,0)+',this.value)"></td>':'')+
      '<td class="mono tx-r text-success bom-sell"'+(_userCan('view_cost')?'>'+sellCellHtml(r):' id="bsell'+Safe.num(r.id,0)+'">\u20b9'+fmtm(r.sell))+'</td>'+
      '<td><input class="bom-note-in" aria-label="Note, row '+(i+1)+'" value="'+esc(r.note||'')+'" title="'+esc(r.note||'')+'" placeholder="Note" onchange="this.title=this.value;onNote('+Safe.num(r.id,0)+',this.value)"></td>'+
      '<td><button type="button" class="btn btn-secondary btn-sm text-danger" aria-label="Remove row" onclick="delRow('+Safe.num(r.id,0)+')" title="Remove row">'+svgIcon('trash',15)+'</button></td>'+
    '</tr>';
  }).join('');

  var allSumHtml=BLD.boms.length>1?
    '<div class="o_card mt3 card-tint">'+
      '<div class="form-label mb2">Summary by BOM</div>'+
      '<table class="mini-tbl">'+
        '<thead><tr>'+
          '<th scope="col">BOM</th><th scope="col" class="tx-r">Items</th><th scope="col" class="tx-r">Qty</th>'+
          (_userCan('view_cost')?'<th scope="col" class="tx-r">Margin</th><th scope="col" class="tx-r">Cost</th>':'')+
          '<th scope="col" class="tx-r">Sell</th>'+
        '</tr></thead><tbody>'+
        all.bomSummaries.map(function(bs,i){
          var bmg=(bs.bom.margin!==null&&bs.bom.margin!==undefined)?bs.bom.margin:BLD.margin;
          var isAct=i===BLD.activeBom;
          return '<tr class="mini-row'+(isAct?' on':'')+'" tabindex="0" role="link" onclick="switchBOM('+i+')">'+
            '<td class="'+(isAct?'fw6':'')+'">'+
            esc(bs.bom.name)+' <button type="button" class="link-btn icn-btn" aria-label="'+esc('Cost breakdown of '+bs.bom.name)+'" title="'+esc('Cost breakdown of '+bs.bom.name)+'" onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()">'+svgIcon('chart')+'</button>'+
            '</td>'+
            '<td class="tx-r tx-m">'+Safe.num(bs.bom.items.length,0)+'</td>'+
            '<td class="tx-r tx-m">'+Safe.num(bs.bomQty,1)+'</td>'+
            (_userCan('view_cost')?'<td class="tx-r text-primary">'+Safe.num(bmg,0)+'%</td>'+
            '<td class="mono tx-r tx-m">\u20b9'+fmtm(bs.cost)+'</td>':'')+
            '<td class="mono tx-r fw6 text-success">\u20b9'+fmtm(bs.sell)+'</td>'+
          '</tr>';
        }).join('')+
        '<tr class="mini-tot">'+
          '<td colspan="'+(_userCan('view_cost')?4:3)+'">Combined Total</td>'+
          (_userCan('view_cost')?'<td class="mono tx-r">\u20b9'+fmtm(all.totalCost)+'</td>':'')+
          '<td class="mono tx-r text-success">\u20b9'+fmtm(all.totalSell)+'</td>'+
        '</tr>'+
      '</tbody></table></div>':
    '';

  var canTpl=_userCan('edit_masters');   // saving a template changes the masters: admin and manager only
  return '<div class="bld-grid-2col">'+
    '<div>'+
      '<div class="o_card mb3">'+
        '<div class="gr3 g2 bld-hdr-grid" role="group" aria-label="Quotation details">'+
          '<div><label class="form-label" for="b-qno">Quote No.</label><input id="b-qno" value="'+esc(BLD.qno)+'"'+_qnoAttrs()+' oninput="BLD.qno=this.value;_bldClearFieldErr(this)"></div>'+
          '<div><div class="bld-lbl"><label class="form-label" for="b-dt">Date</label>'+
            '<span class="field-hint" id="b-dt-fmt" title="The date as it is printed on the quote">'+esc(_fmtDateLong(BLD.date))+'</span></div><input type="date" id="b-dt" value="'+esc(BLD.date)+'" aria-describedby="b-dt-fmt" oninput="BLD.date=this.value;document.getElementById(\'b-dt-fmt\').textContent=_fmtDateLong(this.value)">'+
          '</div>'+
          '<div class="bld-f-wide"><label class="form-label" for="b-ttl">Title</label><input id="b-ttl" maxlength="200" placeholder="Short name for this quote" value="'+esc(BLD.title)+'" oninput="BLD.title=this.value"></div>'+
          '<div class="bld-f-wide"><label class="form-label" for="b-proj">Project</label><input id="b-proj" maxlength="200" placeholder="Project or site name" value="'+esc(BLD.project)+'" oninput="BLD.project=this.value"></div>'+
        '</div>'+
      '</div>'+
      '<div class="o_card o_card_flush">'+
        '<div class="bom-tabs" role="tablist" aria-label="Boxes in this quote">'+
          bomTabsHtml()+
        '</div>'+
        '<div class="bom-toolbar">'+'<div class="bom-toolbar-left">'+'<span class="tx-xs tx-m no-wrap">'+(bom.items||[]).length+((bom.items||[]).length===1?' item':' items')+'</span>'+'<span id="s2-bom-state">'+_bomStateBadge(miss,(bom.items||[]).length)+'</span></div>'+'<div class="bom-toolbar-right">'+'<span class="form-label lbl-inline">Qty</span>'+'<div class="stepper">'+'<button type="button" aria-label="Decrease BOM quantity" onclick="setBomQty(BLD.activeBom,Math.max(1,(activeBOM().qty||1)-1))">&minus;</button>'+'<input type="number" id="s2-bom-qty" value="'+(Safe.num(bom.qty,1)||1)+'" min="1" aria-label="BOM quantity" onchange="setBomQty(BLD.activeBom,+this.value)">'+'<button type="button" aria-label="Increase BOM quantity" onclick="setBomQty(BLD.activeBom,(activeBOM().qty||1)+1)">+</button>'+'</div>'+(_userCan('view_cost')?'<span class="bom-mg"><span class="form-label lbl-inline">Margin %</span><input type="number" id="s2-bom-mk" min="0" max="100" step="0.01" value="'+Safe.num(_bm.v,0)+'" aria-label="Margin % of this BOM (applies to all its products)" title="Margin % on cost for every product of this BOM. Change one product in the table and this shows the average." onchange="setBomMarginAll(BLD.activeBom,this.value)"><span class="tx-xs tx-m no-wrap" id="s2-bom-mk-t">'+(_bm.mixed?'avg':'')+'</span></span>':'')+'<span class="bom-batch"><select id="bb-b" class="bom-batch-sel" aria-label="Batch brand"><option value="">Batch brand&hellip;</option>'+
          ab.map(function(b){return '<option value="'+esc(b.id)+'">'+esc(b.n)+'</option>';}).join('')+'</select>'+'<button type="button" class="btn btn-secondary" onclick="batchBrand()">Apply</button></span>'+'<span class="bom-icos">'+(canTpl?'<button type="button" class="btn btn-secondary bom-ico" onclick="saveBomAsTemplate()" title="Save as template" aria-label="Save as template">'+svgIcon('save')+'</button>':'')+(_hasCostUI()?'<button type="button" class="btn btn-secondary bom-ico" onclick="refreshPrices()" title="Refresh prices: re-read rates from Product Manager (a saved quote keeps its frozen rates until you click this)" aria-label="Refresh prices">'+svgIcon('refresh')+'</button>':'')+(_userCan('view_cost')?'<button type="button" class="btn btn-secondary bom-ico" onclick="showBomBreakdownForQuote(BLD.activeBom)" title="Cost breakdown" aria-label="Cost breakdown">'+svgIcon('chart')+'</button>':'')+'<button type="button" class="btn btn-secondary btn-text-danger bom-ico" onclick="clearBom()" title="Clear all rows of this BOM" aria-label="Clear all rows of this BOM">'+svgIcon('trash')+'</button>'+'</span>'+'</div>'+'</div>'+((bom.items||[]).length>0?
          '<div class="tbl-x"><table class="bom-t" id="bom-table">'+
            '<thead><tr>'+
              '<th scope="col" class="w22">#</th><th scope="col" class="mw155">Product</th>'+
              '<th scope="col" class="mw100">Brand</th><th scope="col" class="w55 tx-c">Qty</th>'+
              (_userCan('view_cost')?'<th scope="col" class="w90 tx-r">Cost rate \u20b9</th><th scope="col" class="w55 tx-r">Margin %</th>':'')+
              '<th scope="col" class="w85 tx-r">Sell \u20b9</th>'+
              '<th scope="col" class="mw80">Note</th><th scope="col" class="w28"></th>'+
            '</tr></thead>'+
            '<tbody id="bom-tb">'+rowsHtml+'</tbody>'+
          '</table></div>'+
          '<button type="button" class="add-row-btn" onclick="addRow()">'+svgIcon('plus',15)+' Add row</button>'
        :
          '<div class="o_view_nocontent o_view_nocontent_inline">'+
            '<div class="o_view_nocontent_title">Empty BOM</div>'+
            '<div class="o_nocontent_help">Add the first row of this BOM.</div>'+
            '<button type="button" class="btn btn-secondary mt3" onclick="addRow()">'+svgIcon('plus',15)+' Add row</button>'+
          '</div>'
        )+
      '</div>'+
      allSumHtml+
    '</div>'+
    '<div class="sum">'+
      '<div class="fw6 mb1">Quote Summary'+(BLD.boms.length>1?' ('+BLD.boms.length+' BOMs)':'')+'</div>'+
      (_userCan('view_cost')?'<div class="sum-row"><span class="tx-m tx-sm">Total cost</span><span class="sum-v" id="sc">\u20b9'+fmtm(all.totalCost)+'</span></div>':'')+
      '<div class="sum-row tx-sm"><span class="tx-m">Total Selling (BOMs, before freight and GST)</span><span class="sum-v text-success fw6" id="ss">\u20b9'+fmtm(all.totalSell)+'</span></div>'+
      s2Row('s2p-fr','+ Freight','',all.fr>0,'\u20b9'+fmtm(all.fr))+
      s2Row('s2p-oth','+ Other charges','',all.oth>0,'\u20b9'+fmtm(all.oth))+
      s2Row('s2p-disc','\u2212 Discount','text-danger',all.discAmt>0,'\u2212\u20b9'+fmtm(all.discAmt))+
      '<div class="sum-row tx-sm"><span class="tx-m" id="gst-c-lbl">GST @ '+Safe.num(bldGstRate(),0)+'%</span><span class="sum-v tx-xs" id="sg">'+(BLD.gst?'\u20b9'+fmtm(all.gstAmt):'not added')+'</span></div>'+
      s2Row('s2p-ro','Round off','',!!ro,(ro>0?'+':'\u2212')+'\u20b9'+fmtm(Math.abs(ro)))+
      '<div class="sum-total"><span>NET PAYABLE</span><span class="sum-v" id="sf">\u20b9'+fmtm(all.final)+'</span></div>'+
            (_userCan('view_cost')?marginLine():'')+
      '<div id="rbreak">'+rBreak(_allRows)+'</div>'+
    '<div class="step-foot">'+
      '<button type="button" class="btn btn-secondary" onclick="stepNav(1)">'+svgIcon('arrowl',15)+' Back</button>'+
      '<span class="step-foot-grp">'+
        '<button type="button" class="btn btn-secondary" onclick="stepNext(2)">Pricing &amp; Terms</button>'+
      '</span>'+
    '</div>'+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   STEP 3: PRICING & TERMS (FIXED FOR MULTI-BOM)
═══════════════════════════════════════════════════════════ */
function _hasCostUI() { return !(_serverMode() && !_canViewCost()); }     // server mode: re-pricing needs the price matrix, which a role without cost does not hold
function bldGstRate() { return totalsOpts(BLD).gstRate; }
function gstLabel() { return 'Add GST @ ' + bldGstRate() + '%'; }
/* Text under the GST checkbox. The rate is FROZEN on the quote when it is saved; if the company rate is different now, say so (QA 1, Q1-6). */
function gstNoteText() {
  var saved = bldGstRate(), co = coGstRate();
  return saved !== co ? 'GST ' + saved + '% (saved). Company rate is now ' + co + '%.' : 'GST rate ' + saved + '%.';
}
/* Writes the note and, when the saved rate differs from the company rate, a [Use xx%] button after it (DOM only, text never markup). */
function _gstRateNote() {
  var el = document.getElementById('s3-gst-note'); if (!el) return;
  el.textContent = gstNoteText();
  var co = coGstRate();
  el.hidden = bldGstRate() === co;      // the note is only shown when the saved rate differs from today's company rate
  if (bldGstRate() === co || _serverMode()) return;
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-secondary'; b.id = 's3-gst-use'; b.style.marginLeft = '8px';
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
  if (!!BLD.gst !== !!on) bldSnapDebounced('Set GST');            // the snapshot is taken BEFORE the change (and only when something changes)
  BLD.gst = !!on;
  autoSaveSchedule();
  updSum();
}

function rStep3(totalCost, totalSell, fr, oth, gstAmt, final) {
  var all = calcAllBoms();
  var T = all.totals;
  var vc = _userCan('view_cost');
  var ncols = vc ? 6 : 5;

  /* ── one row per BOM ── */
  var bomRows = all.bomSummaries.map(function(bs, i){
    var bom = bs.bom;
    var bmg = (bom.margin !== null && bom.margin !== undefined) ? bom.margin : BLD.margin;
    var isActive = i === BLD.activeBom;
    return '<tr class="bom-pick'+(isActive?' on':'')+'" tabindex="0" role="link" onclick="BLD.step=2;switchBOM('+i+')">'+
      '<td>'+
        '<div class="flex ic g2 wrap">'+
        '<span class="fw6">'+esc(bom.name)+'</span>'+(isActive?'<span class="badge badge-primary">Active</span>':'')+
        (vc?'<button type="button" class="btn btn-secondary btn-sm icn-btn" onclick="showBomBreakdownForQuote('+i+');event.stopPropagation()" title="'+esc('Cost breakdown of '+bom.name)+'" aria-label="'+esc('Cost breakdown of '+bom.name)+'">'+svgIcon('chart')+'</button>':'')+
        '</div>'+
      '</td>'+
      '<td class="tx-c tx-m">'+Safe.num(bom.items.length,0)+'</td>'+
      '<td class="tx-c">'+
        '<div class="stepper">'+
        '<button type="button" aria-label="Decrease BOM quantity" onclick="setBomQty('+i+',Math.max(1,(BLD.boms['+i+'].qty||1)-1));event.stopPropagation()">\u2212</button>'+
        '<input type="number" id="s3-bom-qty-'+i+'" value="'+(Safe.num(bom.qty,1)||1)+'" min="1" step="1" aria-label="BOM quantity" onchange="setBomQty('+i+',this.value);event.stopPropagation()" oninput="setBomQty('+i+',this.value,true);event.stopPropagation()" onclick="event.stopPropagation()">'+
        '<button type="button" aria-label="Increase BOM quantity" onclick="setBomQty('+i+',(BLD.boms['+i+'].qty||1)+1);event.stopPropagation()">+</button>'+
        '</div>'+
      '</td>'+
      (vc?
      '<td class="mono tx-r tx-m" id="s3-bom-ucost-'+i+'">\u20b9'+fmtm(bs.unitCost)+'</td>':'')+
      '<td class="mono tx-r" id="s3-bom-usell-'+i+'">\u20b9'+fmtm(bs.unitSell)+'</td>'+
      '<td class="mono tx-r fw6 text-success" id="s3-bom-sell-'+i+'">\u20b9'+fmtm(bs.sell)+'</td>'+
    '</tr>';
  }).join('');

  var chargesCard =
      '<div class="o_card o_card_flush">'+
        '<div class="card-hdr"><div class="card-hdr-title">Charges &amp; Tax</div></div>'+
        '<div class="card-body">'+
          '<div class="chg-row">'+
            '<div>'+
              '<span class="form-label">Freight \u20b9</span>'+
              '<input type="number" id="s3-fr" aria-label="Freight in rupees" value="'+Safe.num(T.freight,0)+'" min="0" step="0.01" onchange="setCharge(\'freight\',this.value,true)" oninput="setCharge(\'freight\',this.value)">'+
            '</div>'+
            '<div>'+
              '<span class="form-label">Other Charges \u20b9</span>'+
              '<input type="number" id="s3-oth" aria-label="Other charges in rupees" value="'+Safe.num(T.other,0)+'" min="0" step="0.01" onchange="setCharge(\'other\',this.value,true)" oninput="setCharge(\'other\',this.value)">'+
            '</div>'+
            '<div>'+
            '<span class="form-label">Discount</span>'+
              '<div class="chg-disc">'+
            '<input type="number" class="disc-in tx-r" id="s3-discount" value="'+Safe.num(numOr(BLD.discount,0),0)+'" min="0" step="0.01" aria-label="Discount" onchange="setDiscount(this.value,true)" oninput="setDiscount(this.value)">'+
            '<select id="s3-disc-type" class="disc-type" aria-label="Discount type" onchange="setDiscType(this.value)">'+
              '<option value="percent"'+(BLD.discType==='amount'?'':' selected')+'>% of BOM subtotal</option>'+
              '<option value="amount"'+(BLD.discType==='amount'?' selected':'')+'>\u20b9 amount</option>'+
            '</select>'+
            '<span id="s3-disc" class="mono fw6 text-danger">\u2014</span>'+
          '</div>'+
            '</div>'+
          '</div>'+
          '<div class="gst-box">'+
            '<div class="flex ic g2">'+
              '<input type="checkbox" class="form-check-input" id="s3-gst" '+(BLD.gst?'checked':'')+' onchange="setGst(this.checked)">'+
              '<label for="s3-gst" id="s3-gst-lbl">'+esc(gstLabel())+'</label>'+
              '<span class="mono fw6 text-primary mh-auto" id="s3-sg">'+(BLD.gst?'\u20b9'+fmtm(T.gst):'not added')+'</span>'+
            '</div>'+
            '<div class="tx-xs tx-m mt1" id="s3-gst-note"'+(bldGstRate()===coGstRate()?' hidden':'')+'>'+esc(gstNoteText())+'</div>'+
          '</div>'+
        '</div>'+
      '</div>';

  var customerCard =
      '<div class="o_card o_card_flush">'+
        '<div class="card-hdr"><div class="card-hdr-title">Site &amp; Terms</div></div>'+
        '<div class="card-body">'+
          '<div class="mb3">'+
            '<span class="form-label">Site Address</span>'+
            '<input id="s3-site" aria-label="Site address" maxlength="200" value="'+esc(BLD.site||'')+'" oninput="BLD.site=this.value">'+
          '</div>'+
          '<div class="mq-terms">'+
            '<div>'+
              '<span class="form-label">Payment Terms</span>'+
              pickBox('s3-terms',BLD.terms,termsList(),'BLD.terms=this.value','Payment terms')+
            '</div>'+
            '<div>'+
              '<span class="form-label">Delivery</span>'+
              pickBox('s3-del',BLD.delivery,deliveryList(),'BLD.delivery=this.value','Delivery')+
            '</div>'+
            '<div>'+
              '<span class="form-label">Validity</span>'+
              pickBox('s3-val',BLD.validity,validityList(),'BLD.validity=this.value','Validity')+
            '</div>'+
          '</div>'+
        '</div>'+
      '</div>';

  function sumRow(id, label, cls, on, val) {
    return '<div id="'+esc(id)+'" class="sum-line'+(cls?' '+Safe.attr(cls):'')+'"'+(on?'':' hidden')+'><span class="tx-m" id="'+esc(id)+'-l">'+esc(label)+'</span><span class="mono fw6" id="'+esc(id)+'-v">'+esc(val)+'</span></div>';
  }

  return '<div class="bld-grid-2col s3-grid">'+

    /* ── LEFT COLUMN ── */
    '<div class="flex col g4">'+

      '<div class="o_card o_card_flush">'+
        '<div class="card-hdr"><div class="card-hdr-title">Pricing by BOM</div></div>'+
        '<div class="tbl-x"><table class="s3-tbl">'+
          '<thead><tr>'+
            '<th scope="col">BOM</th>'+
            '<th scope="col" class="tx-c w60">Items</th>'+
            '<th scope="col" class="tx-c w100">BOM Qty</th>'+
            (vc?'<th scope="col" class="tx-r w100">Unit Cost</th>':'')+
            '<th scope="col" class="tx-r w100">Unit Sell</th>'+
            '<th scope="col" class="tx-r w110">Total Sell</th>'+
          '</tr></thead>'+
          '<tbody id="s3-bom-rows">'+bomRows+'</tbody>'+
          '<tfoot><tr class="s3-foot">'+
            '<td colspan="'+(ncols-1)+'">BOM Subtotal (before freight, other, discount, GST)</td>'+
            '<td class="mono tx-r text-success" id="s3-sell-total">\u20b9'+fmtm(T.subtotal)+'</td>'+
          '</tr></tfoot>'+
        '</table></div>'+
      '</div>'+

      '<div class="mq-s3">'+chargesCard+customerCard+'</div>'+

    '</div>'+

    /* ── RIGHT: LIVE TOTAL PANEL ── */
    '<div class="s3-side">'+
      '<div class="o_card card-tint">'+
        '<div class="card-hdr-title mb3">Quote Summary</div>'+

        (vc?marginLine('3'):'')+

        '<div class="s3-panel">'+
          (vc?'<div class="sum-line"><span class="tx-m">Total cost</span><span class="mono fw6" id="s3-sc">\u20b9'+fmtm(T.cost)+'</span></div>'+
          '<div class="sum-line"><span class="tx-m">Margin earned</span><span class="mono fw6 text-primary" id="s3-blended">\u20b9'+fmtm(round2(T.subtotal-T.cost))+(T.cost>0?' ('+(Math.round((T.subtotal-T.cost)/T.cost*1000)/10)+'%)':'')+'</span></div>'+
          '<div class="sum-sep"></div>':'')+
          '<div class="sum-line"><span class="tx-m">BOM subtotal</span><span class="mono fw6" id="s3-sub">\u20b9'+fmtm(T.subtotal)+'</span></div>'+
          sumRow('s3p-fr','+ Freight','',T.freight>0,'\u20b9'+fmtm(T.freight))+
          sumRow('s3p-oth','+ Other charges','',T.other>0,'\u20b9'+fmtm(T.other))+
          sumRow('s3p-disc','\u2212 Discount','text-danger',T.discount>0,'\u2212\u20b9'+fmtm(T.discount))+
          '<div class="sum-line sum-line-top"><span class="fw6 text-success">Selling (ex-GST)</span><span class="mono fw6 text-success" id="s3-sell">\u20b9'+fmtm(T.taxable)+'</span></div>'+
          '<div class="sum-line"><span class="tx-m" id="sg2-l">'+(BLD.gst?'+ GST @ '+Safe.num(T.gstRate,0)+'%':'GST: not added')+'</span><span class="mono" id="sg2">'+(BLD.gst?'\u20b9'+fmtm(T.gst):'\u2014')+'</span></div>'+
          sumRow('s3p-ro','Round off','',T.roundOff!==0,(T.roundOff>0?'+':'\u2212')+'\u20b9'+fmtm(Math.abs(T.roundOff)))+
        '</div>'+

        '<div class="net-pay">'+
          '<span>NET PAYABLE</span>'+
          '<span class="mono net-pay-v" id="s3-sf">\u20b9'+fmtm(T.payable)+'</span>'+
        '</div>'+
        (_hasCostUI()?'<div class="mt3"><button type="button" class="btn btn-secondary" onclick="refreshPrices()" title="Re-read rates from Product Manager">'+svgIcon('refresh')+'Refresh prices</button></div>':'')+
        '<div class="step-foot">'+
          '<button type="button" class="btn btn-secondary" onclick="BLD.step=2;go(\'build\')">'+svgIcon('arrowl',15)+' Configure BOM</button>'+
          '<span class="step-foot-grp">'+
            '<button type="button" class="btn btn-secondary" onclick="stepNext(3)">Next</button>'+
          '</span>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}

/* Charges / discount setters: update the numbers only - never re-render rows or touch the focused input. */
function setCharge(key, val, commit) {
  var n = (val === '' || val === null || isNaN(+val)) ? 0 : Math.max(0, +val);
  if (commit && val !== '' && val !== null && +val < 0) toast((key === 'freight' ? 'Freight' : 'Other charges') + ' cannot be negative. It was set to 0.', 'warning');
  if (_serverMode()) n = Math.min(9999999999.99, round2(n));          // the database refuses more than 2 decimals
  if (BLD[key] !== n) bldSnapDebounced('Set ' + key);         // before the change, so Ctrl+Z brings back what was typed over; the change event after typing changes nothing and adds no step
  BLD[key] = n;
  autoSaveSchedule();
  if (commit) {
    var el = document.getElementById(key === 'freight' ? 's3-fr' : 's3-oth');
    if (el && +el.value !== n) el.value = n;
  }
  updSum();
}
function setDiscount(val, commit) {
  var n = (val === '' || val === null || isNaN(+val)) ? 0 : Math.max(0, +val);
  var say = function (m) { if (typeof toast === 'function') toast(m, 5000, 'warning'); };
  var box = document.getElementById('s3-discount');
  if (commit && val !== '' && val !== null && +val < 0) say('Discount cannot be negative. It was set to 0.');
  /* an amount above the BOM subtotal would make the quote free or negative: refused with the figure */
  if (BLD.discType === 'amount' && commit && n > 0) {
    var _sub0 = calcQuoteTotals(BLD).subtotal;
    if (n > _sub0) { n = _sub0; say('Discount cannot be more than the BOM subtotal (\u20b9' + fmtm(_sub0) + '). It was set to the subtotal.'); }
  }
  /* a percent above 100 is a typing mistake (200 meant rupees): never turn it silently into 100% off */
  if (BLD.discType !== 'amount' && n > 100) {
    if (!commit) return;
    n = 0; say('A percent discount cannot be more than 100. For rupees, choose "₹ amount".');
  }
  /* a user's discount limit is applied while typing, so the totals never show what the server will refuse */
  var lim = (_serverMode() && typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.role === 'user' && typeof CO !== 'undefined') ? Number(CO.maxDiscountPctUser) : NaN;
  if (typeof CO !== 'undefined' && CO && CO.maxDiscountPctUser !== null && CO.maxDiscountPctUser !== '' && lim >= 0 && lim < 100 && n > 0) {
    var sub = BLD.discType === 'amount' ? calcQuoteTotals(BLD).subtotal : 0;
    var max = BLD.discType === 'amount' ? round2(sub * lim / 100) : lim;
    if (n > max) {
      if (!commit) return;
      n = max; say('Your discount limit is ' + lim + '%. It is set to the limit; ask a manager for more.');
    }
  }
  if (_serverMode()) n = Math.min(9999999999.99, round2(n));
  if (BLD.discount !== n) bldSnapDebounced('Set discount');
  BLD.discount = n;
  autoSaveSchedule();
  if (commit && box && +box.value !== n) box.value = n;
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

  var bomTables = all.bomSummaries.map(function(bs, bi){
    if (!(bs.bom.items || []).length) return '';
    var multi = bs.bomQty > 1;
    var header =
      '<div class="s4-bom-hdr'+(bi?' mt4':'')+'">'+
        '<div class="fw6">'+(bi+1)+'. '+esc(bs.bom.name)+(multi?' <span class="badge badge-primary">\u00d7 '+Safe.num(bs.bomQty,1)+'</span>':'')+'</div>'+
        '<div class="mono tx-sm tx-m">'+Safe.num(bs.bom.items.length,0)+(bs.bom.items.length===1?' item':' items')+
          ' \u00b7 '+(multi?'\u20b9'+fmtm(bs.unitSell)+' \u00d7 '+Safe.num(bs.bomQty,1)+' = ':'')+'<b class="text-success">\u20b9'+fmtm(bs.sell)+'</b></div>'+
      '</div>';
    var rows = bs.rows.map(function(r, i){
      var p = gPr(r.pid), b = gB(r.bid);
      return '<tr>'+
        '<td class="tx-m tx-xs">'+(i+1)+'</td>'+
        '<td><div class="fw6">'+(p?esc(p.n):esc(r.pid))+'</div>'+
          '<div class="tx-xs tx-m">'+esc(StoreUtils.lineSpec(p,r.variant))+'</div></td>'+
        '<td class="tx-m tx-sm">'+(b?esc(b.n):esc(r.bid))+'</td>'+
        '<td class="tx-c fw6">'+esc(String(r.qty))+'</td>'+
        '<td class="mono tx-r">\u20b9'+fmtm(r.unitSell)+'</td>'+
        '<td class="mono tx-r fw6 text-success">\u20b9'+fmtm(r.sell)+'</td>'+
      '</tr>';
    }).join('');
    return header+
      '<div class="rt-wrap mb2">'+
        '<table class="s4-tbl">'+
          '<thead><tr>'+
            '<th scope="col" class="w22">#</th>'+
            '<th scope="col">Component</th>'+
            '<th scope="col" class="w80">Brand</th>'+
            '<th scope="col" class="w55 tx-c">Qty</th>'+
            '<th scope="col" class="w90 tx-r">Sell rate \u20b9</th>'+
            '<th scope="col" class="w100 tx-r">Amount \u20b9</th>'+
          '</tr></thead>'+
          '<tbody>'+rows+'</tbody>'+
        '</table>'+
      '</div>';
  }).join('');

  // label / val are MARKUP built right here (our words, numbers, esc()'d names, a <b>); cls is a fixed keyword, never text from outside
  function s4Line(label, val, cls) {
    return '<tr'+(cls==='top'?' class="s4-top"':cls==='disc'?' class="s4-disc"':'')+'><td>'+Safe.raw(label)+'</td><td class="mono tx-r">'+Safe.raw(val)+'</td></tr>';
  }
  var multiBom = all.bomSummaries.length > 1;
  var totalsTable =
    '<table class="s4-totals">'+
      Safe.raw(multiBom ? all.bomSummaries.map(function(bs, bi){   // each row: s4Line(markup built from esc()'d names and numbers)
        return s4Line((bi+1)+'. '+esc(bs.bom.name)+(bs.bomQty>1?' \u00d7 '+Safe.num(bs.bomQty,1):''), '\u20b9'+fmtm(bs.sell));
      }).join('') : '')+
      s4Line('BOM subtotal', '\u20b9'+fmtm(T.subtotal), multiBom?'top':'')+
      (T.freight?s4Line('+ Freight','\u20b9'+fmtm(T.freight)):'')+
      (T.other?s4Line('+ Other charges','\u20b9'+fmtm(T.other)):'')+
      (T.discount>0?s4Line('\u2212 Discount'+(T.discountType==='percent'?' ('+Safe.num(T.discountPct,0)+'%)':''),'\u2212\u20b9'+fmtm(T.discount),'disc'):'')+
      s4Line('<b>Selling (ex-GST)</b>', '<b>\u20b9'+fmtm(T.taxable)+'</b>', 'top')+
      (T.gstEnabled?s4Line('+ GST @ '+Safe.num(T.gstRate,0)+'%','\u20b9'+fmtm(T.gst)):s4Line('GST','not added (prices are ex-GST)'))+
      (T.roundOff?s4Line('Round off',(T.roundOff>0?'+':'\u2212')+'\u20b9'+fmtm(Math.abs(T.roundOff))):'')+
      '<tr class="s4-net"><td>NET PAYABLE</td><td class="mono tx-r">\u20b9'+fmtm(T.payable)+'</td></tr>'+
    '</table>';

  return '<div class="o_card o_card_flush s4-card">'+
    '<div class="s4-header">'+
      '<div class="flex ic jb wrap g3">'+
        '<div><div class="s4-co">'+esc(CO.name)+'</div>'+
          (function(){ var sub=[CO.tagline,(CO.address||'').split(',')[0]].map(function(x){return String(x||'').trim();}).filter(Boolean).join(' \u00b7 '); return sub?'<div class="tx-sm tx-m">'+esc(sub)+'</div>':''; })()+'</div>'+
        '<div class="tx-r">'+
          '<div class="s4-doc">QUOTATION</div>'+
          '<div class="mono text-primary">'+esc(BLD.qno||'(new)')+'</div>'+
          '<div class="tx-sm tx-m">'+esc(fmtDate(BLD.date))+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="flex g4 mt3 wrap">'+
        [['Customer',BLD.customer],['Project',BLD.project],['Title',BLD.title],['Site',BLD.site]].map(function(kv){
          return '<div><div class="kv-l">'+esc(kv[0])+'</div><div class="fw6">'+esc(kv[1]||'\u2014')+'</div></div>';
        }).join('')+
      '</div>'+
    '</div>'+
    '<div class="card-body">'+bomTables+'</div>'+
    '<div class="card-body s4-foot-body">'+
      totalsTable+
      '<div class="tx-sm tx-m mt2">'+
        '<b>Payment:</b> '+esc(BLD.terms)+'  |  <b>Delivery:</b> '+esc(BLD.delivery)+'  |  <b>Validity:</b> '+esc(BLD.validity)+
      '</div>'+
    '</div>'+
    '<div class="step-foot step-foot-card">'+
      '<button type="button" class="btn btn-secondary" onclick="BLD.step=3;go(\'build\')">'+svgIcon('arrowl',15)+' Pricing &amp; Terms</button>'+
      (_userCan('quote')?'<span class="step-foot-grp"><button type="button" class="btn btn-secondary" onclick="printWithBOMSelector()">'+svgIcon('print')+'Print / PDF</button>'+
      '<button type="button" class="btn '+(BLD.step===4?'btn-primary':'btn-secondary')+'" onclick="saveQuote()">'+svgIcon('save')+'Save quote</button></span>':'')+
    '</div>'+
  '</div>';
}

/* ═══════════════════════════════════════════════════════════
   UPDATED rBuild (FIX DISPATCH)
═══════════════════════════════════════════════════════════ */
/* a known set is picked from a list; "Custom" opens the text box (same id, so save and auto-save read it as before) */
function _uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
/* drop-down choices in a fixed order (shortest first); the company default and values really used take their place in it; Custom is added by pickBox */
function _usedVals(k) { return (DB.quotes || []).map(function (q) { return q[k]; }); }
function _byDays(list) {
  function days(v) { var m = String(v).match(/\d+/); if (/ready/i.test(v)) return 0; if (!m) return 1e9; return +m[0] * (/week/i.test(v) ? 7 : /month/i.test(v) ? 30 : 1); }
  return _uniq(list).sort(function (x, y) { return days(x) - days(y); });
}
function termsList() {
  var order = ['Advance 100%', '100% Before Dispatch', '70% Advance + 30% Before Dispatch', '50% Advance + 50% on Delivery', '30% Advance + 70% Before Dispatch', '100% on Delivery', 'COD',
    '15 Days Credit', '30 Days Credit', '45 Days Credit', '60 Days Credit', '90 Days Credit', 'LC - Letter of Credit'];
  return _uniq(order.concat(ML.paymentTerms, [CO.termsDefault], _usedVals('terms'))).slice(0, 25);
}
function deliveryList() { return _byDays(['Ready Stock', '2-3 Working Days', '3-5 Working Days', '7-8 Working Days', '10-12 Working Days', '15 Working Days', '3-4 Weeks', '4-6 Weeks', CO.deliveryDefault].concat(_usedVals('delivery'))).slice(0, 20); }
function validityList() { return _byDays(['3 Days', '7 Days', '10 Days', '15 Days', '21 Days', '30 Days', '45 Days', '60 Days', '90 Days', CO.validityDefault]); }
function pickBox(id, value, list, onset, label) {
  var v = (value === null || value === undefined) ? '' : String(value), custom = v !== '' && list.indexOf(v) < 0;
  return '<select class="pick-sel" aria-label="' + esc(label) + '" onchange="pickSet(this,\'' + id + '\')">' + (v === '' ? '<option value="" selected>Select…</option>' : '')
    + list.map(function (o) { return '<option value="' + esc(o) + '"' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('')
    + '<option value="__custom"' + (custom ? ' selected' : '') + '>Custom…</option></select>'
    + '<input id="' + id + '" class="pick-in" aria-label="' + esc(label) + ' (custom)" value="' + esc(v) + '" oninput="' + onset + '"' + (custom ? '' : ' hidden') + '>';
}
function pickSet(sel, id) {
  var inp = document.getElementById(id); if (!inp) return;
  if (sel.value === '__custom') { inp.hidden = false; inp.focus(); if (inp.select) inp.select(); return; }      // typing replaces the old choice, it does not join it
  inp.hidden = true; inp.value = sel.value; inp.dispatchEvent(new Event('input', { bubbles: true }));
}

// a narrow laptop shows the short word of each step; the text itself stays complete
function _stepLabel(txt) {
  var x = function (s) { return '<span class="ws-x">' + s + '</span>'; };
  return txt === 'Select Template' ? x('Select ') + 'Template' : txt === 'Configure BOM' ? x('Configure ') + 'BOM' : txt === 'Pricing & Terms' ? 'Pricing' + x(' &amp; Terms') : esc(txt);
}
function rBuild() {
  if (typeof SrvSales !== 'undefined' && SrvSales.on() && !_canViewCost()) SrvSales.schedulePreview();     // a role without cost gets the server's figure for every page of the wizard
  var hasBoms=!!(BLD.boms&&BLD.boms.length);
  var s=hasBoms?Math.min(4,Math.max(1,Math.round(Safe.num(BLD.step,1)))):1;   // BLD may come from a restored draft: the step is always a number 1-4
  var all=calcAllBoms();
  var rows=(all.bomSummaries&&all.bomSummaries.length)?all.bomSummaries.flatMap(function(bs){return bs.rows||[];}):[];
  var cost=all.totalCost||0, sell=all.totalSell||0, fr=all.fr||0, oth=all.oth||0, gstAmt=all.gstAmt||0, final=all.final||0;
  var miss=rows.filter(function(r){return r.pid&&r.rate===0;}).length;
  var STEPS=['Select Template','Configure BOM','Pricing & Terms','Review'];
  /* one scroll (owner): the four steps are sections of one page; BLD.step only says which one to bring into view */
  if(typeof document!=='undefined'&&document.getElementById&&!document.getElementById('wiz-body')) rBuild.lastStep=1;
  if(rBuild.lastStep!==s){ rBuild.lastStep=s; setTimeout(function(){ _wzGo(s); },0); }
  setTimeout(_wzWatch,0);
  var hasItems=(BLD.boms||[]).some(function(b){return (b.items||[]).length>0;});
  var sec=function(n,html){return '<section class="wz-sec" id="wz-'+n+'" data-wz="'+n+'" aria-label="'+esc(STEPS[n-1])+'">'+html+'</section>';};   // no heading: the step bar already names the sections
  return '<div class="o_form_statusbar wiz"><div class="wiz-hdr"><h2 class="wiz-ttl">New Quote — '+esc(STEPS[s-1])+'</h2></div>'+
    '<div class="o_statusbar_status wiz-steps" role="group" aria-label="Quote steps">'+
      STEPS.map(function(txt,i){return '<button type="button" class="o_arrow_button'+(s===i+1?' current':s>i+1?' done':'')+'"'+(s===i+1?' aria-current="step"':'')+' onclick="stepNav('+(i+1)+')"><span class="ws-txt">'+_stepLabel(txt)+'</span></button>';}).join('')+
    '</div></div>'+
    '<div id="wiz-body" class="wz-one">'+
      sec(1,rStep1())+
      (hasBoms?sec(2,rStep2(rows,miss,cost,sell,gstAmt,final,fr,oth)):'')+
      (hasItems?sec(3,rStep3(all.totalCost,all.totalSell,all.fr,all.oth,all.gstAmt,all.final))+sec(4,rStep4()):'')+
      '<div class="wz-more-w"><button type="button" class="wz-more" id="wz-more" data-n="2" onclick="_wzGo(+this.dataset.n)" hidden><span id="wz-more-t">Scroll down</span>'+svgIcon('down',16)+'</button></div>'+
    '</div>';
}
function _wzGo(n){
  var c=document.getElementById('cnt'), el=document.getElementById('wz-'+n);
  if(!c) return;
  if(n<=1||!el||!el.getBoundingClientRect){ c.scrollTop=0; return; }
  c.scrollTop+=el.getBoundingClientRect().top-c.getBoundingClientRect().top-4;
}
/* the step bar follows the scroll; the Review section follows every change made above it */
function _wzMark(){
  var c=document.getElementById('cnt'); if(!c||!c.getBoundingClientRect) return;
  var line=c.getBoundingClientRect().top+Math.min(160,c.clientHeight/3), cur=1;
  for(var n=2;n<=4;n++){ var el=document.getElementById('wz-'+n); if(el&&el.getBoundingClientRect&&el.getBoundingClientRect().top<=line) cur=n; }
  if(c.scrollTop>0&&c.scrollTop+c.clientHeight>=c.scrollHeight-4&&document.getElementById('wz-4')) cur=4;
  var btns=document.querySelectorAll('.wiz-steps .o_arrow_button');
  for(var i=0;i<btns.length;i++){
    btns[i].classList.toggle('current',i+1===cur); btns[i].classList.toggle('done',i+1<cur);
    if(i+1===cur) btns[i].setAttribute('aria-current','step'); else btns[i].removeAttribute('aria-current');
  }
  _wzCue(c);
}
/* "there is more below": names the next section that is not on screen yet; gone at the end of the page */
function _wzCue(c){
  var b=document.getElementById('wz-more'), t=document.getElementById('wz-more-t'); if(!b||!t) return;
  var edge=c.getBoundingClientRect().bottom-90, next=null;
  for(var n=2;n<=4&&!next;n++){ var el=document.getElementById('wz-'+n); if(el&&el.getBoundingClientRect&&el.getBoundingClientRect().top>edge) next=el; }
  b.hidden=!next||c.scrollHeight-c.scrollTop-c.clientHeight<60;
  if(next){ b.setAttribute('data-n',next.getAttribute('data-wz')); t.textContent='Next: '+next.getAttribute('aria-label'); }
}
function _wzReview(){
  var el=document.getElementById('wz-4'); if(!el||!el.getAttribute||el.getAttribute('data-wz')!=='4') return;
  el.innerHTML=Safe.raw(rStep4());
}
function _wzWatch(){
  var c=document.getElementById('cnt'); if(!c||!c.addEventListener) return;
  if(!c._wzBound){
    c._wzBound=true;
    c.addEventListener('scroll',function(){ if(PAGE==='build') _wzMark(); },{passive:true});
    c.addEventListener('change',function(){ if(PAGE==='build') setTimeout(_wzReview,0); });
    if(typeof window!=='undefined'&&window.addEventListener) window.addEventListener('resize',function(){ if(PAGE==='build') _wzMark(); });
  }
  _wzMark();
}

/* ═══════════════════════════════════════════════════════════
   stepNext FIX
═══════════════════════════════════════════════════════════ */
function stepNext(s) {
  var to;
  if(s===1){
    // Allow proceeding with empty BOMs — user can add custom in Step 2
    to=2;
  } else if (s===2) {
    if (!BLD.boms.some(function(b){return (b.items||[]).length>0;})) {
      toast('No box has any item yet. Add a row in Configure BOM to continue.','warning'); return;
    }
    to=3;
  } else {
    to=s+1;
  }
  var move=function(){ BLD.step=to; go('build'); };
  if(to===2) move(); else _bomGate(move);
}

/* ═══════════════════════════════════════════════════════════
   updSum FIX
═══════════════════════════════════════════════════════════ */

function refreshPerBomPrices() { updSum(); }

/* Live totals refresh. Only changes TEXT / visibility of elements that already exist (no re-render), so typing
   in Freight / Other / Discount / BOM qty / markup never loses focus. All numbers come from computeTotals. */
function updSum() {
  if (typeof SrvSales !== 'undefined' && SrvSales.on() && !_canViewCost()) SrvSales.schedulePreview();     // newest request wins; the figure below is provisional until it arrives
  var all = calcAllBoms();
  var T = all.totals;
  var R = function (n) { return '₹' + fmtm(n); };
  function setT(id, txt) { var e = document.getElementById(id); if (e && e.textContent !== txt) e.textContent = txt; }
  function show(id, on) { var e = document.getElementById(id); if (e) e.hidden = !on; }

  var bst = document.getElementById('s2-bom-state'), abs = all.bomSummaries[BLD.activeBom];
  if (bst && abs) bst.innerHTML = Safe.raw(_bomStateBadge(abs.miss, abs.rows.length));

  /* Step 2 sidebar */
  setT('sc', R(T.cost));
  setT('ss', R(T.subtotal));
  setT('sg', T.gstEnabled ? R(T.gst) : 'not added');
  setT('sf', R(T.payable));
  setT('gst-c-lbl', 'GST @ ' + bldGstRate() + '%');

  /* Step 3 table */
  all.bomSummaries.forEach(function (bs, i) {
    setT('s3-bom-sell-' + i, R(bs.sell));
    setT('s3-bom-usell-' + i, R(bs.unitSell));
    setT('s3-bom-ucost-' + i, R(bs.unitCost));
  });
  setT('s3-sell-total', R(T.subtotal));
  setT('s3-disc', T.discount > 0 ? '−' + R(T.discount) : '—');

  /* Step 3 charges card */
  setT('s3-gst-lbl', gstLabel());
  setT('sg', T.gstEnabled ? R(T.gst) : 'not added');
  _gstRateNote();
  var di = document.getElementById('s3-discount');
  if (di) di.classList.toggle('disc-on', T.discount > 0);

  /* Step 3 summary panel */
  setT('s3-blended', R(round2(T.subtotal - T.cost)) + (T.cost > 0 ? ' (' + (Math.round((T.subtotal - T.cost) / T.cost * 1000) / 10) + '%)' : ''));
  setT('s3-sub', R(T.subtotal));
  show('s3p-fr', T.freight > 0); setT('s3p-fr-v', R(T.freight));
  show('s3p-oth', T.other > 0); setT('s3p-oth-v', R(T.other));
  show('s3p-disc', T.discount > 0); setT('s3p-disc-v', '−' + R(T.discount));
  setT('s3-sell', R(T.taxable));
  setT('sg2-l', T.gstEnabled ? '+ GST @ ' + T.gstRate + '%' : 'GST: not added');
  setT('sg2', T.gstEnabled ? R(T.gst) : '—');
  show('s2p-fr', T.freight > 0); setT('s2p-fr-v', R(T.freight));
  show('s2p-oth', T.other > 0); setT('s2p-oth-v', R(T.other));
  show('s2p-disc', T.discount > 0); setT('s2p-disc-v', '−' + R(T.discount));
  show('s2p-ro', !!T.roundOff); setT('s2p-ro-v', (T.roundOff > 0 ? '+' : '−') + R(Math.abs(T.roundOff || 0)));
  show('s3p-ro', T.roundOff !== 0);
  setT('s3p-ro-v', (T.roundOff > 0 ? '+' : '−') + R(Math.abs(T.roundOff)));

  /* markup controls */
  var _mshown = _quoteMgnShown(all);
  setT('mg-val', _mshown + '%');
  setT('mg-val3', _mshown + '%');
  var rng = document.getElementById('mg-rng'); if (rng && +rng.value !== +BLD.margin) rng.value = BLD.margin;
  var _abm = all.bomSummaries[BLD.activeBom], _mkb = document.getElementById('s2-bom-mk');
  if (_mkb && _abm && document.activeElement !== _mkb) { var _bi = _bomMgnInfo(_abm, _abm.bom); if (+_mkb.value !== _bi.v) _mkb.value = _bi.v; setT('s2-bom-mk-t', _bi.mixed ? 'avg' : ''); }

  /* Step 2 item rows (sell column) */
  all.bomSummaries.forEach(function (bs) {
    bs.rows.forEach(function (r) { setT('bsell' + r.id, R(r.sell)); });
  });

  /* Step 2: the cost pill on every BOM tab and the cost-by-category panel follow the rows at once (they were drawn once and went stale) */
  var tabCost = document.querySelectorAll('.bom-tab-cost');
  for (var ti = 0; ti < tabCost.length && ti < BLD.boms.length; ti++) {
    var tt = '\u20b9' + fmtm(bomCostOf(BLD.boms[ti]));
    if (tabCost[ti].textContent !== tt) tabCost[ti].textContent = tt;
  }
  _wzReview();
  setT('s3-sc', R(T.cost));
  setT('s3-sg', T.gstEnabled ? R(T.gst) : 'not added');
  setT('s3-sf', R(T.payable));
  var rbox = document.getElementById('rbreak');
  if (rbox) {
    rbox.innerHTML = Safe.html`${Safe.raw(rBreak(all.bomSummaries.flatMap(function (bs) { return bs.rows || []; })))}`;      /* all BOMs, as the first draw; rBreak escapes every name it prints */
  }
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
  if(n<0){ if(qe)qe.value=it.qty; toast('A quantity cannot be below 0. Type 0 to remove the row.','warning'); return; }
  if(n===0){                                    // 0 = "I do not want this row": ask, never silently turn it into 1
    askConfirm('Quantity 0: remove this row from the BOM?', {title:'Remove row', okLabel:'Remove row', danger:true},
      function(){ delRow(id); autoSaveSchedule(); },
      function(){ var q2=document.getElementById('bqt'+id); if(q2) q2.value=it.qty; });
    return;
  }
  var clamped=false;
  if(n>QTY_MAX){ n=QTY_MAX; clamped=true; }
  if(_serverMode()&&n>999999.999){ n=999999.999; clamped=true; }
  if(it.qty!==normQty(it.pid,n)) bldSnapDebounced('Set qty');
  it.qty=normQty(it.pid,n);
  if(qe&&+qe.value!==it.qty)qe.value=it.qty;    // show the value that is really used
  if(!clamped&&!qtyIsDecimal(it.pid)&&n!==Math.round(n)) toast('This item is counted in whole numbers: '+n+' became '+it.qty+'.',3500,'info');
  if(clamped) toast('Maximum quantity is 1,000,000','warning');
  updSum();
  autoSaveSchedule();
}
function onBrand(id,bid){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  bldSnap('Set brand');
  it.bid=bid;it.cr=null;it.rate=gP(bid,it.pid);
  if(!it.rate&&it.pid&&bid){var _bo=gB(bid),_po=gPr(it.pid);toast('No price: '+(_bo?_bo.n:bid)+' x '+(_po?_po.n:it.pid)+' (BOM "'+_bom.name+'", row '+(_bom.items.indexOf(it)+1)+'). Pick another brand'+(_userCan('view_cost')?', type a rate':'')+' or add the price in Product Manager.','warning');}
  var re=document.getElementById('brt'+id);if(re){re.value=it.rate;re.classList.remove('cr');}
  updSum();
  autoSaveSchedule();
}
function onNote(id,val){var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(it){it.note=val;autoSaveSchedule();}}
/* a new row is blank: nothing is chosen for the user */
function rowEmpty(it){return !it.pid&&!it.bid&&!(+it.qty>0)&&(it.cr===null||it.cr===undefined||it.cr==='')&&!String(it.note||'').trim();}
function dropEmptyRows(boms){(boms||[]).forEach(function(b){if((b.items||[]).some(rowEmpty))b.items=b.items.filter(function(i){return !rowEmpty(i);});});}
/* '' or the message for the first row that was started but has no product or brand */
function unfinishedRow(boms){
  for(var i=0;i<(boms||[]).length;i++){var list=boms[i].items||[];
    for(var j=0;j<list.length;j++){var it=list[j];if(!rowEmpty(it)&&(!it.pid||!it.bid))return 'BOM "'+(boms[i].name||'BOM')+'", row '+(j+1)+': choose a product and a brand, or remove the row.';}}
  return '';
}
function addRow(){
  var _p0=DB.products[0], _b0=aB()[0];
  if(!_p0){toastEMS('There are no products yet. Add products in Product Manager first.','warning',6000,_userCan('edit_masters')?[{label:'Open Product Manager',fn:function(){go('pricelist');}}]:undefined);return;}
  if(!_b0){toastEMS('There is no active brand yet. Add a brand in Master Table first.','warning',6000,_userCan('edit_masters')?[{label:'Open Master Table',fn:function(){openMasterTable();}}]:undefined);return;}
  bldSnap('Add row');var _b=activeBOM();if(!_b.items)_b.items=[];var _nr={id:uid(),pid:'',bid:'',qty:'',cr:null,rate:0,mr:null,note:''};_b.items.push(_nr);go('build');
  var _ps=document.querySelector('#btr'+_nr.id+' select.bom-sel-prod'); if(_ps&&_ps.focus) _ps.focus();}      // the cursor goes to the new row's Product box
function delRow(id){bldSnap('Delete row');var _b=activeBOM();_b.items=(_b.items||[]).filter(function(i){return i.id!==id;});go('build');}
function clearBom(){
  var _b=activeBOM();
  if(!(_b.items||[]).length){_b.items=[];go('build');return;}
  askConfirm('Clear all ' + _b.items.length + ' row' + (_b.items.length === 1 ? '' : 's') + (_b.name ? ' of "' + _b.name + '"' : '') + '?', {title:'Clear BOM', okLabel:'Clear all rows', danger:true}, function(){ bldSnap('Clear BOM'); var b2=activeBOM(); b2.items=[]; go('build'); });
}
function batchBrand(){var sel=document.getElementById('bb-b');if(!sel||!sel.value){toast('Select a brand','warning');return;}bldSnap('Batch brand');var _bb=activeBOM(),_bid=sel.value;_applyBrand(_bb,_bid);go('build');}
function loadTmpl(id){var t=gBom(id);if(!t)return;bldSnap('Load template');var _b=activeBOM();_b.tmplId=id;_b.name=t.n;_b.specs=t.specs||'';_b.items=t.items.map(itemFromTmpl);if(typeof bomMarkSeen==='function')bomMarkSeen(_b);log('Loaded: '+t.n);}
function onRate(id,val){
  var _bom=activeBOM(),it=(_bom.items||[]).find(function(i){return i.id===id;});if(!it)return;
  var re=document.getElementById('brt'+id);
  /* the box itself is read (the handler passes +value, which turns an empty box into 0): empty = back to the Price Matrix price (QA 1, Q1-8) */
  var raw=re?String(re.value).trim():((val===''||val===null||val===undefined)?'':String(val));
  if(raw===''||!isFinite(+raw)){
    resetRate(id);
    toast(effRate(it)>0?'Rate cleared: back to Product Manager price':'No Product Manager price for this brand: the rate is 0',effRate(it)>0?'info':'warning');
    autoSaveSchedule();
    return;
  }
  if (+raw < 0) {                                  // a negative rate is refused: the old rate stays and the box shows it again
    if (re) re.value = effRate(it);
    toast('Rate must be 0 or more. The rate was not changed.', 'warning'); return;
  }
  val = +raw;
  if (val > 999999999.99) { val = 999999999.99; toast('Rate is limited to 9,99,99,999.99. It was set to the limit.', 'warning'); }
  if (_serverMode()) val = Math.min(999999999.99, round2(val));       // the database refuses more than 2 decimals
  if(it.cr!==val) bldSnapDebounced('Set rate');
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
  /* every field a saved quote stores (header, charges, GST, terms, customer link) and every field of every row */
  try {
    return JSON.stringify([BLD.qno,BLD.date,BLD.title,BLD.customer,BLD.customerId,BLD.project,BLD.site,BLD.margin,BLD.freight,BLD.other,
      BLD.gst,BLD.gstRate,BLD.discount,BLD.discType,BLD.terms,BLD.delivery,BLD.validity,
      BLD.boms.map(function(b){return [b.name,b.tmplId,b.margin,b.qty,b.specs,(b.items||[]).map(function(i){return [i.pid,i.bid,i.qty,i.cr,i.rate,i.mr,i.note,i.variant];})];})]);
  } catch (e) { return ''; }
}
function _bldMarkClean() { _bldBase = _bldSig(); }
function _bldDirty() { return !!(BLD && BLD.boms) && _bldSig() !== _bldBase; }
// true = go ahead (nothing to lose, or the user agreed to discard)
// callback style: onYes runs once nothing is left to lose (at once when the estimate is clean, else after the dialog).
// The return value is true when onYes has already run by the time this returns (clean estimate), false while the dialog is open or was declined.
/* how the quote in the editor is named in a question: "Q-0006 (Sun Fields)" when it was saved before, else "The new quote" */
function _bldName() {
  if (BLD && BLD._origId && BLD.qno) return String(BLD.qno) + (BLD.customer ? ' (' + String(BLD.customer).slice(0, 40) + ')' : '');
  return 'The new quote' + (BLD && BLD.customer ? ' for ' + String(BLD.customer).slice(0, 40) : '');
}
function _confirmDiscardBld(what, onYes, onNo) {
  var done = false;
  if (!_bldDirty()) { done = true; if (onYes) onYes(); return done; }
  askConfirm(_bldName() + ' has unsaved changes.\n\nDiscard them and ' + what + '?', {title:'Unsaved changes', okLabel:'Discard changes', danger:true}, function(){
    done = true;
    autoSaveClear();                 // the autosaved draft belonged to the estimate that was just discarded
    if (onYes) onYes();
  }, onNo);
  return done;
}

// the empty estimate; _cid = the company it belongs to (saveQuote refuses to write it into another company)
function _freshBld() {
  var an = _serverMode() ? '' : autoQno();               // server mode: the number is allocated by the server at the first save
  return {
    step:1, qno:an, _autoQno:an, date:today(), title:'New Quote',
    customer:'', project:'', site:'',
    boms:[], activeBom:0,
    margin: coMarkupDefault(), freight:0, other:0, gst: !!CO.gstDefaultOn,
    gstRate: coGstRate(),                 // frozen on the quote; changing the company setting later does not move it
    discount: Math.max(0, numOr(CO.defaultDisc, 0)), discType:'percent',
    terms:CO.termsDefault||'70% Advance + 30% Before Dispatch',
    delivery:CO.deliveryDefault||'7-8 Working Days',
    validity:CO.validityDefault||'30 Days',
    _cid: CURRENT_COMPANY_ID
  };
}
// Unsaved work goes to the draft slot of the company it belongs to (call BEFORE the company or user changes)
var _stashedSig = null, _stashedCid = null;      // the estimate (and company) that was stashed a moment ago: the server switch stashes first, _doSwitchCompany asks again
function _stashBuilder() {
  if (!_bldDirty()) return false;
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) return false;
  var sig = _bldSig();
  if (_stashedSig === sig && _stashedCid === CURRENT_COMPANY_ID) return true;       // already saved: do not write the local copy a second time (after the server draft took over)
  var ok = autoSaveNow() === true;
  if (ok) { _stashedSig = sig; _stashedCid = CURRENT_COMPANY_ID; }
  return ok;
}
// Empty builder for the company that is active NOW (no navigation, no question): after a company switch, login or logout
function _resetBuilder() {
  _asText('');
  clearTimeout(_autoSaveT); _autoSaveDirty = false; _stashedSig = null; _stashedCid = null;
  if (typeof SrvSales !== 'undefined') SrvSales.resetPreview();
  undoReset();
  BLD = _freshBld();
  _bldMarkClean();
}

/* newQuote: returns false when the user keeps the current estimate. force===true skips the check. */
function newQuote(force, onDone){
  var fresh = function(){
    var wasDirty = _bldDirty();
    undoReset();
    if (wasDirty) autoSaveClear();     // the autosaved draft belonged to the estimate that was just discarded
    BLD = _freshBld();
    _bldMarkClean();
    go('build');
    if (typeof onDone === 'function') onDone();
    return true;
  };
  if (force === true) return fresh();
  /* true = the new estimate exists already; false = the "unsaved changes" dialog is open (onDone runs after the user agrees) or the user kept the estimate */
  var started = false;
  _confirmDiscardBld('start a new quote', function(){ started = fresh(); });
  return started;
}

/* openQuote: what a click on a quote does (Quotes row, dashboard row, search result, command palette).
   A quote that can be edited opens in the builder; a void or not-yours quote opens the read-only view. */
function openQuote(id) {
  var q = _byId(DB.quotes, id); if (!q) return;
  if (q.status === 'void' || !_canEditQuote(q)) { openQuoteView(id); return; }
  editQ(id);
}

/* Read-only quote view (CEO decision). Numbers come from the saved snapshot (quote.totals), never from today's prices.
   Cost and markup appear only for roles with view_cost. Named openQuoteView because quoteView() is the print-view builder. */
function _quoteViewHtml(q) {
  var viewCost = _canViewCost();
  var qv = quoteView(q, {useStored:true}), T = qv.totals;
  var isVoid = q.status === 'void';
  var kv = function(label, val) { return '<div><div class="kv-l">'+esc(label)+'</div><div class="kv-v">'+Safe.raw(val)+'</div></div>'; };   // val is markup built here (esc() on every value)
  var h = '';
  if (isVoid) {
    h += '<div class="o_card p3 mb3"><div class="fw6">Reason for voiding</div><div class="tx-sm">'+esc(q.voidReason||'No reason recorded')+
      (q.voidedBy||q.voidedAt?' &middot; '+esc(q.voidedBy||'')+(q.voidedAt?' '+esc(fmtDate(String(q.voidedAt).slice(0,10))):''):'')+'</div></div>';
  } else if (!_canEditQuote(q)) {
    h += '<div class="o_card p3 mb3 tx-sm">'+esc(q.status !== 'draft' ? 'Your role can edit draft quotes only.' : 'You can edit only the draft quotes you created.')+'</div>';
  }
  h += '<div class="auto-grid auto-grid-160 mb4">'+
    kv('Customer', esc(q.customer||'—'))+
    kv('Project', esc(q.project||'—'))+
    kv('Title', esc(q.title||'—'))+
    kv('Date', esc(fmtDate(q.date)||'—'))+
    kv('Validity', esc(q.validity||'—'))+
    (q.site ? kv('Site', esc(q.site)) : '')+
  '</div>';
  // BOM summary: sell amounts only; markup per BOM for view_cost roles
  var rows = qv.boms.map(function(b, i) {
    var L = T.lines && T.lines[i]; if (!L) return '';
    return '<tr><td class="td-c tx-m tx-xs">'+(i+1)+'</td>'+
      '<td><div class="fw6">'+esc(b.name)+'</div>'+(b.specs?'<div class="tx-xs tx-m">'+esc(b.specs)+'</div>':'')+'<div class="tx-xs tx-m">'+Safe.num((b.items||[]).length,0)+((b.items||[]).length===1?' item':' items')+'</div></td>'+
      '<td class="td-c mono">'+Safe.num(L.qty,1)+'</td>'+
      '<td class="td-num">₹'+fmtm(L.unitSell)+'</td>'+
      '<td class="td-num fw6">₹'+fmtm(L.amount)+'</td>'+
      (viewCost?'<td class="td-num text-primary">'+Safe.num(Math.round(L.markup*100)/100,0)+'%</td>':'')+'</tr>';
  }).join('');
  h += '<div class="fw6 mb2">BOMs in this quote</div><div class="tbl-scroll mb4"><table class="mod-table o_list_table qv-boms"><thead><tr><th scope="col" class="td-c">#</th><th scope="col">BOM</th><th scope="col" class="td-c">Qty</th>'+
    '<th scope="col" class="td-num">Unit price ₹</th><th scope="col" class="td-num">Amount ₹</th>'+(viewCost?'<th scope="col" class="td-num">Margin</th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
  // totals chain from the snapshot
  var tr = function(label, val, cls) { return '<tr'+(cls?' class="'+cls+'"':'')+'><td>'+esc(label)+'</td><td class="td-num">'+esc(val)+'</td></tr>'; };
  var tot = tr('Subtotal', '₹'+fmtm(T.subtotal));
  if (T.freight > 0) tot += tr('Freight', '₹'+fmtm(T.freight));
  if (T.other > 0) tot += tr('Other charges', '₹'+fmtm(T.other));
  if (T.discount > 0) tot += tr('Discount'+(T.discountType==='percent'?' ('+Safe.num(T.discountPct,0)+'%)':''), '− ₹'+fmtm(T.discount));
  tot += tr(T.gstEnabled ? 'Taxable amount' : 'Total (excl. GST)', '₹'+fmtm(T.taxable));
  if (T.gstEnabled) tot += tr('GST @ '+Safe.num(T.gstRate,0)+'%', '₹'+fmtm(T.gst));
  if (T.roundOff !== 0) tot += tr('Round off', (T.roundOff>0?'+':'−')+' ₹'+fmtm(Math.abs(T.roundOff)));
  tot += tr('Payable', '₹'+fmtm(T.payable), 'dlg-tot');
  h += '<div class="tbl-scroll mb4"><table class="mod-table dlg-tbl"><tbody>'+tot+'</tbody></table></div>';
  // linked product orders (only for roles that may open that page)
  if (_pageAllowed('purchase')) {
    var pos = (DB.purchases||[]).filter(function(p){ return _eqId(p.qid, q.id); });
    h += '<div class="fw6 mb2">Product orders</div>';
    h += pos.length ? '<div class="mb4">'+pos.map(function(p){
      var prog = SalesUtils.purchaseProgress(p);
      return '<div class="flex ic g2 wrap mb1"><span class="badge badge-secondary">'+Safe.num((p.items||[]).length,0)+((p.items||[]).length===1?' item':' items')+'</span>'+
        '<span class="badge '+(p.void?'badge-secondary':prog.status==='complete'?'badge-success':prog.status==='pending'?'badge-secondary':'badge-info')+'">'+esc(p.void?'Void':stLabel(prog.status))+'</span>'+Safe.raw(poBadges(p))+
        '<span class="tx-sm tx-m">'+esc(fmtDate(p.date)||'')+'</span></div>';
    }).join('')+'<button type="button" class="btn btn-secondary btn-sm mt1" data-id="'+esc(q.id)+'" onclick="viewQuotePurchase(this.dataset.id)">Open product orders</button></div>' : '<div class="tx-sm tx-m mb4">No product order.</div>';
  }
  // notes
  var notes = q.notes || [];
  if (q.note || notes.length) {
    h += '<div class="fw6 mb2">Notes</div>'+(q.note?'<div class="tx-sm mb2">'+esc(q.note)+'</div>':'')+
      notes.map(function(n){ return '<div class="note-item"><div class="note-txt">'+esc(n.text)+'</div><div class="note-ts">'+esc(n.author||'')+' · '+esc(fmtDateTime(n.ts))+'</div></div>'; }).join('');
  }
  return h;
}
function viewQuotePurchase(qid) {
  var q = _byId(DB.quotes, qid); if (!q || !_needPage('purchase')) return;
  purSearch = q.qno; purFilter = 'all'; purShowVoid = (DB.purchases || []).some(function (p) { return p.void && _eqId(p.qid, q.id); }); purFromQuote = q.qno;
  closeMo(); go('purchase');
}
function openQuoteView(id) {
  var q = _byId(DB.quotes, id); if (!q) return;
  if (_serverMode()) { SrvSales.openFresh(id, _showQuoteView, {notes: true}); return; }     // the whole saved quote and its notes
  _showQuoteView(q);
}
function _showQuoteView(q) {
  var id = q.id;
  openMo('Quote ' + q.qno, _quoteRecordBar(q) + _quoteViewHtml(q), null);
  _moFooter('<button class="btn btn-secondary" onclick="closeMo()">Close</button>');
  setTimeout(function(){ setMoSize('record'); }, 30);
  setTimeout(function(){ var c = document.querySelector('#mo-f button'); if (c && c.focus) c.focus(); }, 90);      // Close, not New, has the keyboard
}
/* header line of the record: New, number, Saved, Quick actions, Stage; the counters in one small strip below */
function _quoteRecordBar(q) {
  var isVoid = q.status === 'void', canAdmin = _canSalesAdmin(), qid = esc(q.id);
  var act = function (code, label, cls) { return '<button type="button" class="btn btn-secondary'+(cls?' '+cls:'')+'" data-id="'+qid+'" onclick="'+Safe.raw(code)+'">'+esc(label)+'</button>'; };
  /* icons for the quote's own actions; Make / Open product order, Send and Restore stay text */
  var ic = function (icon, label, code, cls) { return actIcon(icon, label, code, q.id, cls); };
  var hasPO = (DB.purchases || []).some(function (p) { return p && !p.void && _eqId(p.qid, q.id); });
  var tools = ic('print', 'Print / PDF', 'printQ(this.dataset.id)') +
    ((!isVoid && _canEditQuote(q)) ? ic('edit', 'Edit', 'closeMo();editQ(this.dataset.id)') : '') +
    (isVoid ? '' : ic('share', 'Share', 'closeMo();shareQuote(this.dataset.id)')) +
    ic('clone', 'Clone', 'closeMo();cloneQuote(this.dataset.id)') + ic('version', 'New version', 'closeMo();newVersion(this.dataset.id)') +
    ic('note', 'Notes', 'closeMo();openNotes(this.dataset.id)') +
    ((canAdmin && !isVoid && _userCan('quote.void')) ? ic('void', 'Void quote', 'voidQuote(this.dataset.id)', 'text-danger') : '') +
    ((canAdmin && !isVoid && _userCan('po.manage')) ? act('closeMo();genPur(this.dataset.id)', hasPO ? 'Open product order' : 'Make product order') : '') +
    ((!canAdmin && _serverMode() && q.status === 'draft' && _canEditQuote(q) && _userCan('quote.send')) ? act('closeMo();sendMyDraft(this.dataset.id)', 'Send quote (mark as sent)') : '') +
    ((isVoid && _isAdmin() && _userCan('quote.restore')) ? act('restoreQuote(this.dataset.id)', 'Restore') : '');
  /* per-box access: a status move the person's boxes forbid is shown greyed out (sent = quote.send, won / lost / draft = quote.decide); the server refuses it anyway */
  var stBox = function (s) { return _userCan(s === 'sent' ? 'quote.send' : (s === 'void' ? 'quote.void' : 'quote.decide')); };
  var stage = (canAdmin && EDITABLE_STATUSES.indexOf(q.status) >= 0 && (_userCan('quote.send') || _userCan('quote.decide')))
    ? '<select class="lh-stage" aria-label="Status" data-id="'+qid+'" onchange="recStage(this.dataset.id,this.value)">' + EDITABLE_STATUSES.map(function (s) { return '<option value="'+Safe.attr(s)+'"'+(q.status===s?' selected':(stBox(s)?'':' disabled'))+'>Status: '+esc(stLabel(s))+'</option>'; }).join('') + '</select>'
    : '<span class="lh-stage-ro" title="Status of this quote. Change it from the Quotes list.">Status: '+esc(stLabel(q.status))+'</span>';
  var boms = q.boms && q.boms.length ? q.boms : [{ items: q.items || [] }];
  var parts = boms.reduce(function (s, b) { return s + (b.items || []).length; }, 0);
  return '<div class="rec-bar"><button type="button" class="btn btn-secondary" onclick="closeMo();newQuote()">New</button>' +
    '<span class="rec-name mono">'+esc(q.qno)+'</span><span class="rec-saved">Saved</span>' + (isVoid ? '' : expiryBadge(q)) + tools + stage + '</div>' +
    '<div class="rec-counts"><span>BOMs <b>'+Safe.num(boms.length,0)+'</b></span><span>Items <b>'+Safe.num(parts,0)+'</b></span><span>Amount <b>₹'+fmtm(quoteView(q, {useStored:true}).totals.payable)+'</b></span></div>';
}
function recStage(id, value) {
  var pg = PAGE, q0 = _byId(DB.quotes, id);
  function tail() {
    if (_serverMode()) { closeMo(); return; }      // the list shows the new stage when the server has accepted it
    if (PAGE !== pg) go(pg);
    var q = _byId(DB.quotes, id); if (q) _showQuoteView(q);
  }
  if (q0 && SalesUtils.normStatus(value) === 'lost' && q0.status !== 'lost' && !_qStRefuse(q0, 'lost') && _canSalesAdmin()) { _qLostAsk(id, tail); return; }      // Lost asks for its optional reason first
  updQSt(id, value);
  tail();
}

/* editQ: open a saved quote in the builder (replaces the current estimate only after the unsaved-changes check) */
var _editWarned = {};      // quotes whose "already sent" warning was answered Yes in this session (the question is not asked twice for one quote)
function editQ(id){
  var q=_byId(DB.quotes,id);if(!q)return;
  if (q.status==='void') { toast(q.qno+' is void and cannot be edited', 'warning'); return; }
  if (!_canEditQuote(q)) { toast(q.status!=='draft' ? 'Your role can edit draft quotes only' : 'You can edit only the draft quotes you created', 'warning'); return; }
  /* a quote the customer may already hold: say so before it is changed (Clone keeps the old one as it is) */
  if ((q.status === 'sent' || q.status === 'won') && !_editWarned[q.id]) {
    var _poE = (DB.purchases || []).filter(function (p) { return _eqId(p.qid, q.id) && !p.void; })[0];
    askConfirm(q.qno + ' is ' + q.status + ', so the customer may already hold it. Nothing changes until you save. Saving a change replaces what is stored here.' + (_poE ? '\n\nIts product order' + (_poE.no ? ' ' + _poE.no : '') + ' is not changed by this edit.' : '') + '\n\nTo keep the old quote as it is, use Clone and change the copy.', { title: 'Open ' + q.qno + ' for editing?', okLabel: 'Open for editing', extra: { label: 'Print instead', run: function () { printQ(id); } } }, function () { _editWarned[q.id] = true; editQ(id); });
    return;
  }
  _confirmDiscardBld('open ' + q.qno, function(){
    if (!_serverMode()) { _openQuoteInBuilder(q); return; }
    SrvSales.openFresh(id, function(fq){        // the latest saved version, with its lock stamp
      if (fq.status === 'void' || !_canEditQuote(fq)) { openQuoteView(id); return; }
      _openQuoteInBuilder(fq);
    });
  });
}
function _openQuoteInBuilder(q){
  _draftChecked = true;      // see _cloneInto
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
    _origId:q.id, _cid:CURRENT_COMPANY_ID, _v:q._v};
  if (typeof bomMarkSeen === 'function') BLD.boms.forEach(function (x) { bomMarkSeen(x); });
  if (typeof SrvSales !== 'undefined') SrvSales.resetPreview();
  _bldMarkClean();
  if(typeof rBuild==='function') rBuild.lastStep=null;      // show the step the quote opens on
  go('build');
}

/* ═══════════════════════════════════════════════════════════
   saveQuote
   - matched by id only, never by number
   - a NEW quote whose number already exists asks before taking the next free number
   - an edit merges into the old record (notes, share data, createdAt, status survive) and stamps updatedAt
═══════════════════════════════════════════════════════════ */
// After a quote is saved: the counter of its prefix follows the number (a number typed far ahead does not raise it),
// and a changed quote number is copied to the product orders that carry it.
function _afterQuoteSaved(saved, old) {
  _ensureCounters();
  SalesUtils.noteQuoteSaved(DB.counters, DB.quotes, _quotePrefix(), saved.qno, saved.id, !!saved.qnoManual);   // a hand-typed number never raises the counter (QA 2, Q2-M3)
  if (old && String(old.qno) !== String(saved.qno)) {
    (DB.purchases||[]).forEach(function(p){ if (_eqId(p.qid, saved.id)) p.qno = saved.qno; });
    log('Quote number changed: ' + old.qno + ' → ' + saved.qno);
  }
}
function saveQuote(){
  dropEmptyRows(BLD.boms);
  var half=unfinishedRow(BLD.boms);
  if(half){toast(half,'warning');return;}
  if(!BLD.boms.some(function(b){return (b.items||[]).length>0;})){toast('The quote has no items. Add a row in Configure BOM, then save.', 'warning');return;}
  var priced=function(){
    var zr=zeroRateItems(BLD.boms);
    if(zr.length){
      askConfirm('These items have a rate of ₹0 and will be quoted at ₹0:\n\n'+zr.slice(0,12).join('\n')+(zr.length>12?'\n… and '+(zr.length-12)+' more':'')+'\n\nSave anyway?', {title:'Items without a price', okLabel:'Save anyway', danger:true}, _saveQuoteCustomer);
      return;
    }
    _saveQuoteCustomer();
  };
  if(typeof bomChangeGate==='function') bomChangeGate(priced); else priced();
}
/* Q2: a quote without a customer cannot be matched to a WhatsApp number or to the Customers page. Ask once, with "Save anyway"; "Add customer" goes to the box. */
function _saveQuoteCustomer(){
  if (String(BLD.customer || '').trim() || BLD._noCustOk) { _saveQuoteStep2(); return; }
  askConfirm('This quote has no customer. It cannot be matched to the phone number of a customer for WhatsApp, or found on the Customers page.' + '\n\nSave it without a customer?',
    {title:'No customer chosen', okLabel:'Save anyway', cancelLabel:'Add customer', focus:'cancel'},
    function(){ BLD._noCustOk = true; _saveQuoteStep2(); },
    _bldAddCustomer);
}
/* "Add customer": the builder at the step that has the Customer box, the box open for typing, the cursor in it */
function _bldAddCustomer(){
  BLD.step = 1; go('build');
  setTimeout(function(){ try { var i = document.getElementById('s1-cust'); if (i && i.focus) i.focus(); } catch (e) {} }, 40);
}
/* A-04: after a save the toast carries Share and Print for the quote that was just saved (Save, then Share is the most common job) */
function _savedToast(q, msg) {
  if (typeof toastEMS !== 'function') { toast(msg); return; }
  var acts = [{ label: 'Share', fn: function () { shareQuote(q.id); } }, { label: 'Print', fn: function () { printQ(q.id); } }];
  toastEMS(msg, 'success', 9000, acts);
}
/* A-03: after the FIRST save of a new version, the new quote gets "Revision of Q-0003" and the old one "Revised as Q-0012" (the notes of the quote record) */
function _revLink(q, rev) {
  if (BLD) delete BLD._revOf;
  if (!q || !rev) return;
  var t1 = 'Revision of ' + rev.qno, t2 = 'Revised as ' + q.qno;
  q.revOf = rev.qno; q.revOfId = rev.id;                       // in memory in server mode (the notes are the lasting record), saved with the quote in local mode
  var src = _byId(DB.quotes, rev.id);
  if (_serverMode()) {
    var one = function (rec, text) {
      Store.action('quotes', rec.id, 'notes', { note: text }).catch(function () { toast('The note "' + text + '" could not be added to ' + rec.qno + '. Add it from Notes if you need it.', 6000, 'warning'); });
    };
    one(q, t1); if (src) one(src, t2);
    return;
  }
  var now = _nowIso(), who = _userName();
  q.notes = [{ text: t1, ts: now, author: who }].concat(q.notes || []);
  if (src) { src.notes = [{ text: t2, ts: now, author: who }].concat(src.notes || []); }
  try { persistDB(); } catch (e) {}
  log('New version: ' + q.qno + ' is a revision of ' + rev.qno);
}
/* the hint about a missing customer comes AFTER a save that worked, never before an error */
function _saveTip() { if (!BLD.customer || !String(BLD.customer).trim()) toast('Tip: add the customer name before you share the quote.', 3000); }
/* a field the save refused: the toast says it, the box is marked, the message stays under it, and the cursor is there */
function _bldFieldErr(id, msg) {
  toast(msg, 4500, 'error');
  var el = document.getElementById(id); if (!el) return;
  _bldClearFieldErr(el);
  el.classList.add('is-invalid'); el.setAttribute('aria-invalid', 'true');
  var d = document.createElement('div'); d.className = 'field-err'; d.id = id + '-err'; d.textContent = msg;
  if (el.parentNode) el.parentNode.appendChild(d);
  el.setAttribute('aria-describedby', d.id);
  try { el.scrollIntoView({ block: 'center' }); el.focus(); } catch (e) {}
}
function _bldClearFieldErr(el) {
  if (!el) return;
  el.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
  var d = document.getElementById(el.id + '-err'); if (d && d.parentNode) d.parentNode.removeChild(d);
}
function _saveQuoteStep2(){
  if(!BLD.boms||!BLD.boms.some(function(b){return (b.items||[]).length>0;})) return;
  if (_serverMode()) { SrvSales.saveQuote().then(function (q) { if (q) _saveTip(); }); return; }       // the server numbers, prices, freezes and locks; the screen takes its answer
  _ensureCounters();
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) { toast("This quote belongs to another company. Switch back to save it, or start a new quote.", 5000, "error"); return; }
  var old = BLD._origId ? _byId(DB.quotes, BLD._origId) : null;
  if (BLD._origId && !old) { delete BLD._origId; toast('The original quote no longer exists — saving as a new quote', 3500); }
  if (old && old.status === 'void') { toast(old.qno + ' is void and cannot be changed', 'warning'); return; }
  if (old && !_canEditQuote(old)) { toast('You can change only the draft quotes you created', 'warning'); return; }
  // guard (Sales-fix): an estimate opened in another company must never overwrite a quote here

  // number: required, and not used by any other quote
  var qno = String(BLD.qno || '').trim();
  if (!qno) { _bldFieldErr('b-qno', 'Enter a quote number.'); return; }
  var clash = SalesUtils.findQuoteNoClash(DB.quotes, qno, old ? old.id : undefined);
  if (clash) {
    if (old) { _bldFieldErr('b-qno', 'Quote number ' + qno + ' is already used by another quote. Change the number and save again.'); return; }
    var nxt = autoQno();
    askConfirm('Quote number ' + qno + ' already exists (' + (clash.customer || 'no customer') + ').\n\nSave this quote as ' + nxt + ' instead?', {title:'Quote number in use', okLabel:'Save as ' + nxt}, function(){
      BLD.qno = nxt; BLD._autoQno = nxt;
      var _bq = document.getElementById('b-qno'); if (_bq) _bq.value = nxt;
      _saveQuoteFinish(nxt, old);
    });
    return;
  }
  _saveQuoteFinish(qno, old);
}
function _saveQuoteFinish(qno, old){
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
  if (old && SalesUtils.quoteChangedForPO(old, saved)) {      // its product orders were made from the old content: flag them (QA 2, Q2-L12)
    (DB.purchases || []).forEach(function(po){ if (_eqId(po.qid, saved.id) && !po.void) { po.quoteChanged = true; po.quoteChangedAt = now; } });
  }
  _afterQuoteSaved(saved, old);      // quote counter (per prefix) + number change copied to its product order

  try {
    persistDB();
    autoSaveClear();
    BLD._origId = saved.id;          // later saves of this estimate update this quote
    _bldMarkClean();
    _updateCounts();
    log('Quote saved: '+saved.qno+' — ₹'+fmtm(SalesUtils.quotePayable(saved)));
    if (!old && BLD._revOf) _revLink(saved, BLD._revOf);          // New version: the two quotes point at each other (notes), once, after the first save
    _savedToast(saved, saved.qno+' saved — ₹'+fmtm(SalesUtils.quotePayable(saved)||0));
    _saveTip();
    go('quotes');
  } catch(e) {
    console.error('saveQuote failed:', e);
    toast('The quote was not saved: this browser could not store it (storage may be full or blocked). Keep this tab open, free some space, then press Save again.', 8000, 'error');
  }
}

/* ═══════════════════════════════════════════════════════════
   PRINT  (quote and product order)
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
  return {id:src.id, qno:src.qno, date:src.date, title:src.title, customer:src.customer, custSnap:src.customerSnap||null, project:src.project, site:src.site,
    terms:src.terms, delivery:src.delivery, validity:src.validity, boms:boms, totals:T, opts:o,
    stored: !!(opts && opts.useStored && src.totals), isVoid: src.status === 'void'};
}
var _printCtx = null;

/* The price table: BOM rows add up to Sub-Total, then freight, other, discount, taxable, GST, round off, NET PAYABLE. */
function priceTableHtml(boms, T){
  var rows = '', sNo = 0;
  boms.forEach(function(b, i){
    var L = T.lines[i]; if (!L) return;
    if (!L.amount && !(b.items||[]).length) return;
    sNo++;
    rows += '<tr>' +
      '<td class="c" style="width:34px">' + sNo + '</td>' +
      '<td><div class="dsc">' + esc(b.name) + '</div>' +
        (b.specs ? '<div class="sub">' + esc(b.specs) + '</div>' : '') +
        '<div class="sub">' + (b.items||[]).length + ((b.items||[]).length === 1 ? ' component' : ' components') + '</div></td>' +
      '<td class="c num" style="width:50px">' + Safe.num(L.qty, 1) + '</td>' +
      '<td class="c" style="width:44px">Nos</td>' +
      '<td class="r num" style="width:98px">₹' + fmtm(L.unitSell) + '</td>' +
      '<td class="r num" style="width:108px;font-weight:700">₹' + fmtm(L.amount) + '</td>' +
    '</tr>';
  });
  return '<div class="items"><table><thead><tr>' +
    '<th class="c">Sr</th><th>Description</th><th class="c">Qty</th><th class="c">Unit</th><th class="r">Rate ₹</th><th class="r">Amount ₹</th>' +
  '</tr></thead><tbody>' + rows + '</tbody></table></div>';
}
/* totals box (right) + the amount in words (left): sub-total, freight, other, discount, taxable, GST, round-off, NET PAYABLE */
function summaryHtml(T){
  function row(label, val, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : ' class="tot"') + '><td>' + esc(label) + '</td><td class="r num">' + esc(val) + '</td></tr>'; }
  var adj = T.freight > 0 || T.other > 0 || T.discount > 0;
  var r = row('Sub-total', '₹' + fmtm(T.subtotal));
  if (T.freight > 0) r += row('Freight charges', '₹' + fmtm(T.freight));
  if (T.other > 0) r += row('Other charges', '₹' + fmtm(T.other));
  if (T.discount > 0) r += row('Discount' + (T.discountType === 'percent' ? ' (' + Safe.num(T.discountPct, 0) + '% of sub-total)' : ''), '− ₹' + fmtm(T.discount));
  if (T.gstEnabled || adj) r += row(T.gstEnabled ? 'Taxable amount (excl. GST)' : 'Total (excl. GST)', '₹' + fmtm(T.taxable));
  if (T.gstEnabled) r += row('GST @ ' + Safe.num(T.gstRate, 0) + '%', '₹' + fmtm(T.gst));
  if (T.roundOff !== 0) r += row('Round off', (T.roundOff > 0 ? '+ ' : '− ') + '₹' + fmtm(Math.abs(T.roundOff)));
  r += '<tr class="net"><td>NET PAYABLE' + (T.gstEnabled ? '' : ' (excl. GST)') + '</td><td class="r num">₹' + fmtm(T.payable) + '</td></tr>';
  return '<div class="sumrow">' +
    '<div class="words wordsline"><div class="lbl">Amount in words</div><b>' + esc(SalesUtils.rupeesInWords(T.payable)) + '</b></div>' +
    '<div class="sumbox"><table><tbody>' + r + '</tbody></table></div></div>';
}

/* The filled technical fields of the box's BOM, under its name in the annexure. Only while the box still holds that BOM's products and
   quantities (another brand is fine): a changed box must not print the ratings of the BOM it started from. */
function annexSpecHtml(b){
  if (typeof BomAttrs === 'undefined' || b.tmplId === null || b.tmplId === undefined) return '';
  var t = gBom(String(b.tmplId)); if (!t) return '';
  var rows = function (list) { return (list || []).filter(function (i) { return i.pid; }).map(function (i) { return i.pid + '|' + (+i.qty || 0); }).sort().join(';'); };
  if (rows(b.items) !== rows(t.items)) return '';
  return BomAttrs.printHtml(t.attrs, t.cat);
}
/* Annexure: the components of every box with quantity only (owner 2026-12-07: no rate / amount per component). The box price stays on its own line. */
function detailHtml(boms, T, title){
  var out = '<div class="annex-ttl">' + esc(title || 'Annexure — Bill of materials') + '</div><div class="annex-sub">Components of each box. Quantities are per box.</div>';
  boms.forEach(function(b, bi){
    var L = T.lines[bi]; if (!L || !(b.items||[]).length) return;
    out += '<div class="boxhdr">' + (bi+1) + '. ' + esc(b.name) + (b.specs ? ' · ' + esc(b.specs) : '') + ' · ' + b.items.length + (b.items.length === 1 ? ' component' : ' components') + annexSpecHtml(b) + '</div>' +
      '<div class="items"><table><thead><tr>' +
        '<th class="c" style="width:30px">Sr</th><th>Component</th><th style="width:96px">Brand</th>' +
        '<th class="c" style="width:98px">Qty</th>' +
      '</tr></thead><tbody>';
    b.items.forEach(function(it, ii){
      var p = gPr(it.pid), br = gB(it.bid), li = L.items[ii];
      var pnm = it._pn ? it._pn : (p ? p.n : it.pid), psp = it._pn ? (it._sp ? StoreUtils.lineSpec(p, it.variant, it._sp) : (it.variant || '')) : StoreUtils.lineSpec(p, it.variant), bnm = it._bn ? it._bn : (br ? br.n : '');      // a saved quote prints the names it was saved with
      out += '<tr><td class="c">' + (ii+1) + '</td>' +
        '<td><div class="dsc">' + esc(pnm) + '</div>' + (psp ? '<div class="sub">' + esc(psp) + '</div>' : '') + '</td>' +
        '<td>' + (bnm ? esc(bnm) : '—') + '</td>' +
        '<td class="c num">' + esc(String(li.qty)) + ' ' + esc(unitOf(it.pid)) + '</td></tr>';
    });
    out += '</tbody></table></div>';
  });
  return out;
}

/* BOM Print Selector.  view = a quoteView(); with no argument the wizard's current draft is printed. */
function printWithBOMSelector(view) {
  if (!view && _serverMode()) { SrvSales.printFromBuilder(); return; }      // a printout is made from the SAVED quote
  if (!view) { dropEmptyRows(BLD.boms); var half = unfinishedRow(BLD.boms); if (half) { toast(half, 'warning'); return; } }
  view = view || quoteView(BLD);
  var n = view.boms.length;
  if (n === 0) { toast('Nothing to print. Add at least one item to a BOM first.', 'warning'); return; }
  var zr = zeroRateItems(view.boms);
  if (zr.length) {
    askConfirm('These items have a rate of ₹0 and will print as ₹0:\n\n' + zr.slice(0, 12).join('\n') + (zr.length > 12 ? '\n… and ' + (zr.length - 12) + ' more' : '') + '\n\nContinue to print?', {title:'Items without a price', okLabel:'Continue to print', danger:true}, function(){ _printSelectorOpen(view); });
    return;
  }
  _printSelectorOpen(view);
}
function _printSelectorOpen(view) {
  var n = view.boms.length;
  _printCtx = view;
  var T = view.totals;

  var bomRows = view.boms.map(function(b, i) {
    var L = T.lines[i];
    var qtyTxt  = L.qty > 1 ? ' \xd7' + Safe.num(L.qty, 1) : '';
    return '<label class="opt-card">' +
      '<input type="checkbox" class="form-check-input" id="psel-' + i + '" checked>' +
      '<div class="grow">' +
        '<div class="fw6">' + esc(b.name) + esc(qtyTxt) + '</div>' +
        '<div class="tx-sm tx-m">' + (b.items||[]).length + ((b.items||[]).length === 1 ? ' item' : ' items') +
          (b.specs ? ' \xb7 ' + esc(b.specs) : '') + '</div>' +
      '</div>' +
      '<span class="mono fw6 text-success shrink">\u20b9' + fmtm(L.amount) + '</span>' +
    '</label>';
  }).join('');

  var body =
    _profileGapLine() +
    '<div class="mb4"' + (n === 1 ? ' hidden' : '') + '>' +
      '<div class="dlg-step">Step 1 \u2014 Select BOMs to include</div>' +
      '<div class="flex col g2">' + bomRows + '</div>' +
      '<div class="flex g2 mt2">' +
        '<button type="button" class="btn btn-secondary" onclick="pSelAll(true)">Select all</button>' +
        '<button type="button" class="btn btn-secondary" onclick="pSelAll(false)">None</button>' +
      '</div>' +
      '<div class="tx-sm tx-m mt2">All BOMs of ' + esc(view.qno) + ': NET PAYABLE \u20b9' + fmtm(T.payable) + '</div>' +
    '</div>' +
    (n === 1 ? '' : '<div class="dv"></div>') +
    '<div>' +
      '<div class="dlg-step">' + (n === 1 ? '' : 'Step 2 \u2014 ') + 'Print content</div>' +
      '<div class="flex col g2">' +
        '<label class="opt-card">' +
          '<input type="radio" class="form-check-input" name="pmode" value="summary" checked>' +
          '<div>' +
            '<div class="fw6">Summary only (recommended)</div>' +
            '<div class="tx-sm tx-m">' +
              'One line per BOM, then charges, GST and NET PAYABLE' +
            '</div>' +
          '</div>' +
        '</label>' +
        '<label class="opt-card">' +
          '<input type="radio" class="form-check-input" name="pmode" value="detail">' +
          '<div>' +
            '<div class="fw6">Summary with BOM items</div>' +
            '<div class="tx-sm tx-m">' +
              'Adds a page with the items of each BOM: brand and quantity' +
            '</div>' +
          '</div>' +
        '</label>' +
      '</div>' +
    '</div>';

  openMo('Print Quotation Options', body, null);

  setTimeout(function() {
    setMoSize('sm');var mf = document.getElementById('mo-f');
    if (mf) mf.innerHTML =
      '<button class="btn btn-secondary" onclick="closeMo()">Cancel</button>' +
      '<button class="btn btn-primary" id="mo-print-btn" data-n="' + Safe.num(n, 0) + '" onclick="_doPrint(+this.dataset.n)">' +
        svgIcon('print') + 'Print / Save PDF' +
      '</button>';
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
  if (!sel.length) { toast('Select at least one BOM to print'); return; }
  var modeEl = document.querySelector('[name="pmode"]:checked');
  var detail = !!(modeEl && modeEl.value === 'detail');
  var view = _printCtx;
  closeMo();
  setTimeout(function() { printQuote(sel, detail, view); }, 60);
}

/* One font stack for every printed document (quote, product order) */
/* Customer-document palette: the quote and purchase-order printouts are the customer's paper, not the app screen, and the print window
   cannot read the app's CSS variables. The values are written once, here; the documents use var(--d-*). (data-parity-allow: customer documents)
   Structure of every document (the Hub's record-document shell): letterhead row (logo + company on the left, title + number on the right),
   one accent rule, the body tables, a signature box, a thin footer. */
var DOC_VARS = ':root{--d-ink:#212529;--d-ink2:#495057;--d-muted:#6c757d;--d-line:#dee2e6;--d-line2:#e9ecef;--d-fill:#f1f3f5;--d-paper:#f8f9fa;--d-brand:#0071e3;--d-brand-lt:#eaf2fd;--d-white:#fff;}';
var PRINT_FONT = '"Segoe UI",Roboto,Arial,Helvetica,sans-serif';
/* Page-break rules shared by every printed document: rows, totals, terms, signature and the party boxes are never cut in half, the table
   header repeats on every page, a heading never sits alone at the bottom of a page, the totals rows stay together. */
function printBreakCss() {
  return 'tr,.terms,.bank,.sig,.party,.wordsline,.doc-block,.tot,.net,.sumbox{break-inside:avoid;page-break-inside:avoid}' +
    'thead{display:table-header-group}tfoot{display:table-footer-group}' +
    '.sec-hdr,.annex-ttl{break-after:avoid;page-break-after:avoid}' +
    'tr.tot{break-after:avoid;page-break-after:avoid}' +
    '@page{size:A4;margin:12mm}';
}
/* Shared CSS for the quote and purchase-order prints */
function printCss(){
  return '*{box-sizing:border-box;margin:0;padding:0}' +
    'body{font-family:' + PRINT_FONT + ';font-size:11.5px;line-height:1.45;color:var(--d-ink);background:var(--d-white);-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.pg{max-width:820px;margin:0 auto;padding:26px 30px 30px}' +
    /* letterhead */
    '.lh{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding-bottom:12px;border-bottom:2px solid var(--d-brand)}' +
    '.lh-co{display:flex;align-items:flex-start;gap:14px;min-width:0}' +
    '.logo-img-print{max-height:54px;max-width:170px;width:auto;height:auto;object-fit:contain}' +
    '.co-mark{display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:8px;background:var(--d-brand);color:var(--d-white);font-size:17px;font-weight:700}' +
    '.co-name{font-size:17px;font-weight:700;color:var(--d-ink);line-height:1.2}' +
    '.co-info{font-size:10.5px;color:var(--d-muted);margin-top:3px;line-height:1.55}' +
    '.doc-block{text-align:right;flex-shrink:0}' +
    '.doc-ttl{font-size:21px;font-weight:700;letter-spacing:.08em;color:var(--d-brand)}' +
    '.doc-no{font-size:13px;font-weight:700;margin-top:3px}' +
    '.doc-meta{font-size:10.5px;color:var(--d-muted);margin-top:1px}' +
    /* parties */
    '.parties{display:flex;gap:14px;margin-top:14px}' +
    '.party{flex:1;border:1px solid var(--d-line);border-radius:6px;padding:9px 12px;min-width:0}' +
    '.lbl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--d-muted);margin-bottom:3px}' +
    '.pname{font-size:12.5px;font-weight:700}' +
    '.ptxt{font-size:10.5px;color:var(--d-ink2);margin-top:1px}' +
    /* tables */
    'table{width:100%;border-collapse:collapse}' +
    '.items{margin-top:14px;border:1px solid var(--d-line);border-radius:6px;overflow:hidden}' +
    'th{padding:7px 9px;background:var(--d-fill);font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--d-ink2);text-align:left;border-bottom:1px solid var(--d-line)}' +
    'td{padding:7px 9px;border-bottom:1px solid var(--d-line2);vertical-align:top;font-size:11px}' +
    'tbody tr:last-child td{border-bottom:0}' +
    '.r{text-align:right}.c{text-align:center}.num{font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.dsc{font-weight:700;font-size:11.5px}.sub{font-size:10px;color:var(--d-muted);margin-top:1px}' +
    /* totals + words */
    '.sumrow{display:flex;justify-content:space-between;gap:14px;margin-top:12px;align-items:flex-start}' +
    '.words{flex:1;font-size:10.5px;color:var(--d-ink2);padding-top:4px}.words b{color:var(--d-ink)}' +
    '.sumbox{width:290px;border:1px solid var(--d-line);border-radius:6px;overflow:hidden}' +
    '.sumbox table td{padding:5px 10px;font-size:11px;border-bottom:1px solid var(--d-line2)}' +
    '.sumbox tr.net td{background:var(--d-brand);color:var(--d-white);font-weight:700;font-size:13px;border-bottom:0;padding:8px 10px}' +
    /* bank, terms, signature */
    '.two{display:flex;gap:14px;margin-top:14px}' +
    '.bank,.terms{flex:1;border:1px solid var(--d-line);border-radius:6px;padding:9px 12px;font-size:10.5px;color:var(--d-ink2);min-width:0}' +
    '.kv{display:flex;gap:6px;margin-top:2px}.kv b{min-width:84px;color:var(--d-ink);font-weight:600}' +
    '.foot{margin-top:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px}' +
    '.sig{min-width:200px;text-align:center}.sig-sp{height:38px}' +
    '.sig-ln{border-top:1px solid var(--d-ink2);padding-top:4px;font-size:10.5px;font-weight:600}.sig-co{font-size:9.5px;color:var(--d-muted)}' +
    '.fine{font-size:9.5px;color:var(--d-muted)}' +
    /* annexure: the components of every box, on its own page */
    '.annex{break-before:page;page-break-before:always}' +
    '.annex-ttl{font-size:14px;font-weight:700;color:var(--d-brand);margin-bottom:2px}' +
    '.annex-sub{font-size:10.5px;color:var(--d-muted);margin-bottom:4px}' +
    '.boxhdr{margin-top:12px;font-size:11.5px;font-weight:700;padding:6px 9px;background:var(--d-brand-lt);border:1px solid var(--d-line);border-bottom:0;border-radius:6px 6px 0 0}' +
    '.boxhdr .spec{font-weight:400;margin-top:3px}.boxhdr .sp{margin-top:2px}.boxhdr .sp b{font-weight:700}' +
    '.boxhdr+.items{margin-top:0;border-radius:0 0 6px 6px}' +
    'td,.pname,.ptxt,.kv span{overflow-wrap:anywhere}' +      /* a long name or note wraps instead of being cut */
    '.pbt{text-align:center;margin-bottom:14px}' +
    '.pbt button{padding:8px 24px;border:1px solid var(--d-brand);background:var(--d-brand);color:var(--d-white);border-radius:5px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit}' +
    '.pbt button.sec{background:var(--d-white);color:var(--d-brand);margin-left:8px}' +
    printBreakCss() +
    '@media print{.pbt{display:none}.pg{padding:0;max-width:none}}';
}
/* the letterhead: company on the left, the document title + number on the right. `right` = markup of the title block (built by the caller with esc()) */
function printLetterhead(right, noContact){
  var logoHtml = _logoImg('print');       // png / jpeg / webp data URL only (SafeUI.logoSrc), alt text escaped
  var lines = [];
  if (CO.tagline) lines.push(esc(CO.tagline));
  var addr = [CO.address, CO.city && CO.city !== CO.address ? CO.city : '', [CO.state, CO.pin].filter(Boolean).join(' ')].filter(Boolean).map(esc).join(', ');
  if (addr) lines.push(addr);
  var contact = [CO.phone ? 'Phone: ' + esc(CO.phone) : '', CO.email ? esc(CO.email) : '', CO.website ? esc(CO.website) : ''].filter(Boolean).join(' &nbsp;&middot;&nbsp; ');
  if (contact && !noContact) lines.push(contact);     // contact details once, at the start
  var ids = [CO.gstin ? 'GSTIN: ' + esc(CO.gstin) : '', CO.pan ? 'PAN: ' + esc(CO.pan) : ''].filter(Boolean).join(' &nbsp;&middot;&nbsp; ');
  if (ids) lines.push(ids);
  var mark = logoHtml ? '<div>' + logoHtml + '</div>' : '<div class="co-mark">' + esc(SafeUI.initials(CO.name || 'MY SOLAR')) + '</div>';
  var text = '<div><div class="co-name">' + esc(CO.name || 'MY SOLAR') + '</div>' + (lines.length ? '<div class="co-info">' + lines.join('<br>') + '</div>' : '') + '</div>';
  var pos = CO.logoPos;                                           /* Company Profile > logo position: left (default) | center | right */
  var co = pos === 'right' ? '<div class="lh-co">' + text + mark + '</div>'
         : pos === 'center' ? '<div class="lh-co" style="flex-direction:column;align-items:center;text-align:center;flex:1">' + mark + text + '</div>'
         : '<div class="lh-co">' + mark + text + '</div>';
  return '<div class="lh">' + co + '<div class="doc-block">' + right + '</div></div>';
}
/* a label + value line; nothing is printed when the value is empty (no "Delivery:" with nothing after it) */
function printKv(label, value) {
  var v = String(value === null || value === undefined ? '' : value).trim();
  return v ? '<div class="kv"><b>' + esc(label) + '</b><span>' + esc(v) + '</span></div>' : '';
}
/* bank block (only when the company profile has bank details), terms block, signature, screen-only buttons */
function printBankBlock() {
  var rows = printKv('Bank', CO.bankName) + printKv('Account no.', CO.bank) + printKv('IFSC', CO.ifsc) + printKv('UPI', CO.upi);
  return rows ? '<div class="bank"><div class="lbl">Bank details</div>' + rows + '</div>' : '';
}
function printSignature() {
  return '<div class="sig"><div class="sig-sp"></div><div class="sig-ln">Authorised Signatory</div><div class="sig-co">For ' + esc(CO.name || 'MY SOLAR') + '</div></div>';
}
function printButtons() {
  return '<div class="pbt"><button onclick="window.print()">Print / Save as PDF</button><button class="sec" onclick="window.close()">Close</button></div>';
}
/* the customer for the "Quotation for" box: the snapshot saved with the quote (name, firm, address, GSTIN ...), else the customer record, else the name */
function printPartyInfo(view) {
  var snap = view.custSnap && typeof view.custSnap === 'object' ? view.custSnap : null;
  if (!snap || !snap.name) {
    var c = (DB.customers || []).filter(function(x){ return String(x.name || '').trim() === String(view.customer || '').trim(); })[0];
    if (c) snap = { name: c.name, firm: c.firm, address: c.address, city: c.city, state: c.state, pin: c.pin, gstin: c.gstin, phone: c.phone, email: c.email };
  }
  snap = snap || { name: view.customer || '' };
  var name = snap.firm && snap.firm !== snap.name ? snap.firm : (snap.name || view.customer || '');
  var contact = snap.firm && snap.firm !== snap.name ? snap.name : '';
  var addr = [snap.address, snap.city, [snap.state, snap.pin].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return { name: name || '—', lines: [contact ? 'Attn: ' + contact : '', addr, snap.gstin ? 'GSTIN: ' + snap.gstin : '', snap.phone ? 'Phone: ' + snap.phone : '', snap.email || ''].filter(Boolean) };
}

/* The ONE place a print popup is opened and written (CEO decision 2026-10-14: document.write stays for now).
   Every value in `body` was escaped by its builder (esc / Safe.*), `title` is escaped by SafeUI.printDoc, `css` is our
   constant stylesheet, and the only script in the page is the constant window.print() / window.close() button handlers.
   Returns false when the browser blocked the popup. */
function _openPrintWindow(title, css, body, blockedMsg) {
  var W = window.open('', '_blank');
  if (!W || W.closed) { toast(blockedMsg || 'Popup blocked, so nothing was printed. Allow popups for this site in the browser address bar and try again.', 'warning'); return false; }
  W.document.write(SafeUI.printDoc({title: title, css: DOC_VARS + css, body: body}));   // REVIEW-accepted: see the comment above
  W.document.close();
  return true;
}

/* Print a quote. view = quoteView() of the wizard draft or of a SAVED quote (explicit - the global BLD is never swapped). */
function printQuote(selectedIndices, includeBOMDetail, view){
  view = view || quoteView(BLD);
  var boms = view.boms, T = view.totals, partialNote = '';
  if (!boms || !boms.length) { toast('Nothing to print. Add at least one item to a BOM first.', 'warning'); return; }
  if (selectedIndices && selectedIndices.length && selectedIndices.length < boms.length) {
    partialNote = SalesUtils.partialLabel(selectedIndices, boms.length);   // "Partial quotation: BOM 1 and 3 of 3": freight, discount and GST are those of the whole quote
    boms = boms.filter(function(_, i){ return selectedIndices.indexOf(i) >= 0; });
    if (!boms.length) { toast('Tick at least one BOM to print.', 'warning'); return; }
    T = computeTotals(bomsForTotals(boms), view.opts);   // partial print: totals of the chosen BOMs only
  }

  var detailSection = includeBOMDetail ? detailHtml(boms, T) : '';
  var party = printPartyInfo(view);
  var body =
    '<div class="pg">' + printButtons() +
    printLetterhead(
      (view.isVoid ? '<div style="position:fixed;top:42%;left:0;right:0;text-align:center;font-size:130px;font-weight:800;letter-spacing:.1em;color:rgba(215,0,21,.20);transform:rotate(-22deg);pointer-events:none;z-index:9">VOID</div>' : '') +
      '<div class="doc-ttl">' + (view.isVoid ? 'QUOTATION (VOID)' : 'QUOTATION') + '</div>' +
      '<div class="doc-no">' + esc(view.qno) + '</div>' +
      '<div class="doc-meta">Date: ' + esc(fmtDate(view.date)||'') + '</div>' +
      (partialNote ? '<div class="doc-meta" style="font-weight:700;color:var(--d-brand)">' + esc(partialNote) + '</div>' : '')) +
    '<div class="parties">' +
      '<div class="party"><div class="lbl">Quotation for</div><div class="pname">' + esc(party.name) + '</div>' +
        party.lines.map(function(l){ return '<div class="ptxt">' + esc(l) + '</div>'; }).join('') + '</div>' +
      '<div class="party"><div class="lbl">Project / site</div><div class="pname">' + esc(view.project || (!/^New (Estimate|Quote)$/.test(view.title) && view.title) || '—') + '</div>' +
        (view.site ? '<div class="ptxt">' + esc(view.site) + '</div>' : '') + '</div>' +
    '</div>' +
    priceTableHtml(boms, T) +
    summaryHtml(T) +
    '<div class="two">' + printBankBlock() +
      '<div class="terms"><div class="lbl">Terms &amp; conditions</div>' +
        printKv('Payment', view.terms) + printKv('Delivery', view.delivery) + printKv('Validity', view.validity) +
        printKv('Note', CO.noteDefault || 'All prices in INR. GST as applicable per prevailing government norms.') + '</div>' +
    '</div>' +
    '<div class="foot"><div class="fine">' + esc(CO.name || 'MY SOLAR') + ' · Quotation ' + esc(view.qno) + '</div>' + printSignature() + '</div>' +
    (includeBOMDetail ? '<div class="annex">' + printLetterhead('<div class="doc-ttl" style="font-size:15px">ANNEXURE</div><div class="doc-no">' + esc(view.qno) + '</div><div class="doc-meta">' + esc(party.name) + '</div>', true) +
      '<div style="margin-top:12px">' + detailSection + '</div></div>' : '') +
    '</div>';
  _openPrintWindow('Quotation – ' + (view.qno == null ? '' : view.qno), printCss(), body);
}

/* Print a SAVED quote from the list: uses the stored snapshot, not the wizard and not today's prices. */
function printQ(id){
  var q=DB.quotes.find(function(q){return String(q.id)===String(id);});if(!q)return;
  if(_serverMode()){ SrvSales.openFresh(id, function(fq){ printWithBOMSelector(quoteView(fq,{useStored:true})); }); return; }   // printed from the SAVED server record
  printWithBOMSelector(quoteView(q,{useStored:true}));
}
function onProd(sel, id) {
  var _bom = activeBOM();
  if (!_bom) return;
  var it = (_bom.items||[]).find(function(i){ return i.id===id; });
  if (!it) return;
  var pid = sel.value;
  bldSnap('Set product');
  it.pid = pid; it.variant = ''; it.cr = null;
  var bf = aB().filter(function(b){ return _hasPrice(b.id,pid); });
  if (bf.length) it.bid = bf[0].id;
  if (!pid) it.bid = '';
  it.rate = gP(it.bid, pid);
  it.qty = pid ? normQty(pid, it.qty) : it.qty;
  var bs = document.getElementById('bbr'+id);
  if (bs) {
    var pB = aB().filter(function(b){ return _hasPrice(b.id,pid); });
    var oB = aB().filter(function(b){ return !_hasPrice(b.id,pid); });
    bs.innerHTML = (it.bid ? '' : '<option value="" selected>Select brand</option>') + (pB.length ? '<optgroup label="Has price">' +
      pB.map(function(b){ return '<option value="'+esc(b.id)+'"'+(b.id===it.bid?' selected':'')+'>'+esc(b.n)+_brandPriceTxt(b.id,pid)+'</option>'; }).join('') +
      '</optgroup>' : '') +
      (oB.length ? '<optgroup label="No price">' +
      oB.map(function(b){ return '<option value="'+esc(b.id)+'"'+(b.id===it.bid?' selected':'')+' class="opt-dim">'+esc(b.n)+'</option>'; }).join('') +
      '</optgroup>' : '');
    bs.value = it.bid;
  }
  var re2 = document.getElementById('brt'+id);
  if (re2) { re2.value = effRate(it); re2.classList.remove('cr'); }
  var qe2 = document.getElementById('bqt'+id);
  if (qe2) { qe2.value = it.qty; qe2.step = qtyStep(pid); }
  updSum();
}


/* Does this brand have a price for this product? A role without cost asks the sell prices (server mode), the others the price matrix.
   The option text carries the cost price only for a role that may see cost (QA 1, Q1-1). */
function _hasPrice(bid, pid) {
  if (typeof SrvSales !== 'undefined' && SrvSales.on() && !_canViewCost()) return SrvSales.sellRate(bid, pid) !== undefined;
  return DB.prices[bid+'_'+pid] !== undefined;
}
function _brandPriceTxt(bid, pid) { return _canViewCost() ? ' \u20b9' + fmtm(DB.prices[bid+'_'+pid]) : ''; }

// Add product_cats to DB if missing
var DEFAULT_PRODUCT_CATS = ['Enclosure','DC Protection','AC Protection','AC Control','Wiring','Cable','Glands & Lugs','Structural','Indicators','Others'];
if (!DB.product_cats) DB.product_cats = DEFAULT_PRODUCT_CATS.slice();



/* ─────────────────────────────────────────────────────────────
   GLOBAL SEARCH ENGINE
───────────────────────────────────────────────────────────── */
var _gsQ = '', _gsActive = -1, _gsResults = [], _gsFilter = 'all', _gsDebounce = null, _gsNotes = [];
var _gsFilters = [
  {k:'all',     label:'All',       icon:'search'},
  {k:'quotes',  label:'Quotes',    icon:'doc'},
  {k:'orders',  label:'Product Orders', icon:'cart'},
  {k:'boms',    label:'BOM Manager', icon:'box'},
  {k:'products',label:'Products',  icon:'cart',     masters:true},
  {k:'brands',  label:'Brands',    icon:'tag',      masters:true},
  {k:'price',     label:'Prices',    icon:'rupee',  masters:true},
  {k:'customers', label:'Customers', icon:'customer'},
];
// products, brands and prices belong to the masters pages: the roles that cannot open them do not see them in the search either
function _gsVisibleFilters() { return _gsFilters.filter(function(f){ return _gsAllowed(f.k); }); }   // by role: see _gsAllowed

function gSearchInput(val) {
  _gsQ = val.trim();
  _gsActive = -1;
  clearTimeout(_gsDebounce);
  _gsDebounce = setTimeout(function(){ gSearchRender(); }, 120);
}

function gSearchFocus() {
  if (_gsQ.length > 0) gSearchRender();
}

/* after Esc closes the search the keyboard goes back to the search icon, not to the page body */
function _gsBackToIcon() { var b = document.getElementById('searchTrigger'); if (b && b.focus) b.focus(); }
function gSearchKey(e) {
  if (e.key==='Escape') {
    e.stopPropagation();                         // first Esc clears the text, second Esc closes the panel
    if (_gsQ) gSearchClear(); else { closeOdooSearch(); _gsBackToIcon(); }
    return;
  }
  if (e.key==='Enter'){e.preventDefault();var _n=document.querySelectorAll('.gs-item');if(_gsActive<0&&_n.length)_gsActive=0;if(_gsActive>=0)gSearchGo(_gsActive);return;}
  var items=document.querySelectorAll('.gs-item'); if(!items.length)return;
  if(e.key==='ArrowDown'){e.preventDefault();_gsActive=Math.min(_gsActive+1,items.length-1);gSearchHighlight(items);}
  else if(e.key==='ArrowUp'){e.preventDefault();_gsActive=Math.max(_gsActive-1,0);gSearchHighlight(items);}
}

function gSearchHighlight(items) {
  items.forEach(function(el, i) { el.classList.toggle('gs-active', i === _gsActive); el.setAttribute('aria-selected', i === _gsActive ? 'true' : 'false'); });
  var _inp = document.getElementById('osearchInput');
  if (_inp) { if (items[_gsActive] && items[_gsActive].id) _inp.setAttribute('aria-activedescendant', items[_gsActive].id); else _inp.removeAttribute('aria-activedescendant'); }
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

/* Which search chips / result kinds a role gets: no Prices (they are cost) without view_cost + edit_masters,
   no Products / Brands without Masters (their results open Masters). QA 2, Q2-H2 / Q2-L5 */
function _gsAllowed(k) {
  if (k === 'price') return _userCan('view_cost') && _userCan('edit_masters') && _userCan('price.edit');
  if (k === 'products' || k === 'brands') return _pageAllowed('masters');
  if (k === 'orders') return _pageAllowed('purchase');           // the page rule of the menu: a role that cannot open Product Orders does not find them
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
  _gsNotes = [];                                  // conditions that were typed but do nothing: said under the box instead of silently giving a long list
  for (var _ck in conditions) {
    if (!/^(status|cat|margin|mgn|markup|cost|sell|date)$/.test(_ck)) _gsNotes.push(_ck + ': is not a search condition. Use status:, cat: or date:.');
    else if (!_cost && /^(margin|mgn|markup|cost|sell)$/.test(_ck)) _gsNotes.push(_ck + ': is not available for your role and was left out.');
  }
  function matchCond(obj) {
    for (var k in conditions) {
      var cv = conditions[k];
      if (!_cost && (k === 'margin' || k === 'mgn' || k === 'markup' || k === 'cost' || k === 'sell')) continue;   // cost-based filters are for admin / manager only
      if (k === 'status') {      // status: belongs to quotes only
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

  /* the shared matcher (js/search-match.js): case, spaces, units, word order and small typos do not matter */
  function found(list, textOf) { return SearchMatch.filter(cleanQ, list, textOf); }
  var related = [];                                // "Related" BOMs go after every exact result

  // ── BOM TEMPLATES (first) ──
  if (filter === 'all' || filter === 'boms') {
    var bm = SearchMatch.boms(cleanQ, DB.boms.filter(function(b) { return matchCond({cat:b.cat}); }), DB);
    var bomResult = function(b, type) {
      return {
        type: type, id: b.id,
        title: b.n,
        sub: b.cat + (b.specs?' \u00b7 '+b.specs:'') + ' \u00b7 ' + b.items.length + (b.items.length === 1 ? ' item' : ' items') + (_canViewCost() ? ' \u00b7 \u20b9' + fmt(tmplCost(b)) : ''),
        tag: b.cat, tagClass: 'text-primary',
        icon: 'box',
        action: function(){ showBomBreakdown(b.id); }
      };
    };
    bm.exact.slice(0, 40).forEach(function(b) { results.push(bomResult(b, 'bom')); });
    related = bm.related.map(function(b) { return bomResult(b, 'bomrel'); });
  }

  // ── QUOTES ──
  if (filter === 'all' || filter === 'quotes') {
    found(DB.quotes.filter(matchCond), function(q) { return [q.qno, q.customer, q.project, q.title, q.site, q.status].filter(Boolean).join(' '); }).slice(0, 40).forEach(function(q) {
      results.push({
        type: 'quote', id: q.id,
        title: q.qno + ' \u2014 ' + (q.customer||'No customer'),
        sub: (q.project||q.title) + (q.status ? ' \u00b7 ' + stLabel(q.status) : '') + ' \u00b7 \u20b9' + fmtm(SalesUtils.quotePayable(q)),
        tag: q.status ? stLabel(q.status) : '', tagClass: {draft:'',sent:'text-info',won:'text-success',lost:'text-danger',void:''}[q.status]||'',
        icon: 'doc',
        action: function(id){ return function(){ openQuote(id); }; }(q.id)
      });
    });
  }

  // ── PRODUCTS ──
  if ((filter === 'all' || filter === 'products') && _gsAllowed('products')) {
    found(DB.products.filter(function(p) { return matchCond({cat:p.cat}); }), function(p) { return [p.n, p.cat, p.spec].filter(Boolean).join(' '); }).slice(0, 40).forEach(function(p) {
      results.push({
        type: 'product', id: p.id,
        title: p.n,
        sub: p.cat + (p.spec?' \u00b7 '+p.spec:''),
        tag: p.cat, tagClass: '',
        icon: 'cart',
        action: function(){ _plFilter = p.n; go('pricelist'); }
      });
    });
  }

  // ── BRANDS ──
  if ((filter === 'all' || filter === 'brands') && _gsAllowed('brands')) {
    found(DB.brands.filter(function(b) { return matchCond({cat:b.cat}); }), function(b) { return [b.n, b.cat, b.note].filter(Boolean).join(' '); }).slice(0, 40).forEach(function(b) {
      results.push({
        type: 'brand', id: b.id,
        title: b.n,
        sub: b.cat + (b.note?' \u00b7 '+b.note:'') + (b.on?'':' \u00b7 Inactive'),
        tag: b.on?'Active':'Off', tagClass: b.on?'text-success':'text-danger',
        icon: 'tag',
        action: function(){ mTab='brands'; go('masters'); }
      });
    });
  }

  // ── PRODUCT ORDERS ──  number, quote, customer, status. Only a status: condition applies to an order.
  if ((filter === 'all' || filter === 'orders') && _gsAllowed('orders') && Object.keys(conditions).every(function(k){ return k === 'status'; })) {
    var poSt = function(po) { return po.void ? 'void' : _purStatus(po); };
    var poTxt = function(po) { var st = poSt(po); return po.void ? 'Void' : st === 'complete' ? 'Complete' : st === 'pending' ? 'Pending' : 'Partial'; };
    found((DB.purchases || []).filter(function(po) { return matchCond({status: poSt(po)}); }), function(po) { return [po.no, po.qno, po.customer, po.title, _purProject(po), poTxt(po)].filter(Boolean).join(' '); }).slice(0, 40).forEach(function(po) {
      var st = poSt(po), stTxt = poTxt(po);
      var its = po.items || [];
      var tot = its.reduce(function(s, i){ return s + (+(i.qty) || 0) * (+(i.pRate || i.rate) || 0); }, 0);
      results.push({
        type: 'po', id: po.id,
        title: (po.no ? po.no + ' \u00b7 ' : 'Product order \u00b7 ') + (po.qno || '') + ' \u2014 ' + (po.customer || 'No customer'),
        sub: stTxt + ' \u00b7 ' + its.length + (its.length === 1 ? ' item' : ' items') + (_cost && tot ? ' \u00b7 \u20b9' + fmtm(tot) : ''),
        tag: stTxt, tagClass: po.void ? '' : st === 'complete' ? 'text-success' : st === 'partial' ? 'text-info' : '',
        icon: 'cart',
        action: function(p){ return function(){ purSearch = p.no || p.qno || ''; purFilter = 'all'; purShowVoid = !!p.void; go('purchase'); purOpenItems(p.id); }; }(po)
      });
    });
  }

  // CUSTOMERS  (status: / cost conditions do not apply to a customer)
  if ((filter === 'all' || filter === 'customers') && conditions.status === undefined) {
    found(DB.customers, function(cust) { return [cust.name,cust.firm,cust.city,cust.phone].filter(Boolean).join(' '); }).slice(0, 40).forEach(function(cust) {
      var qc=SU.customerQuotes(DB,cust).length;      // by customerId; the typed name only for legacy quotes with a unique customer name
      results.push({
        type:'customer',id:cust.id,
        title:cust.name+(cust.firm?' — '+cust.firm:''),
        sub:(cust.city||'')+(cust.phone?' · '+cust.phone:'')+(qc?' · '+qc+' quote'+(qc!==1?'s':''):''),
        tag:'Customer',tagClass:'text-info',
        icon:'customer',
        action:function(){go('customers');}
      });
    });
  }

  // ── PRICE ENTRIES ──  (brand x product, so ids that contain "_" are no problem). Prices are cost: view_cost + edit_masters only.
  if (filter === 'price' && _gsAllowed('price') && conditions.status === undefined) {
    var priced = [];
    DB.brands.forEach(function(b) {
      DB.products.forEach(function(p) {
        var key = b.id + '_' + p.id;
        if (Object.prototype.hasOwnProperty.call(DB.prices, key)) priced.push({b:b, p:p, key:key});
      });
    });
    found(priced, function(x) { return [x.b.n, x.p.n, x.p.cat].join(' '); }).slice(0, 40).forEach(function(x) {
      results.push({
        type: 'price',
        title: x.p.n + ' \u2014 ' + x.b.n,
        sub: x.p.cat + ' \u00b7 Rate: \u20b9' + fmt(DB.prices[x.key]),
        tag: '\u20b9' + fmt(DB.prices[x.key]), tagClass: 'text-success',
        icon: 'rupee',
        action: function(){ pmFilter = x.p.n; go('price'); }
      });
    });
  }

  return results.concat(related);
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
    bar.innerHTML = _gsVisibleFilters().map(function(f){
      var cnt = gSearch(_gsQ, f.k).length;
      return '<button type="button" class="gs-chip'+(f.k===_gsFilter?' gs-chip-on':'')+'" data-f="'+esc(f.k)+'" onclick="gSearchSetFilter(this.dataset.f)"'+(!cnt && f.k!==_gsFilter && f.k!=='all'?' disabled aria-disabled="true" title="'+Safe.attr('No '+f.label.toLowerCase()+' match')+'"':'')+'>'+
        svgIcon(f.icon,14)+esc(f.label)+(cnt?' <span class="gs-cnt">('+cnt+')</span>':'')+
      '</button>';
    }).join('');
  }

  if (!_gsResults.length) {
    var _vis = _gsVisibleFilters().filter(function(f){ return f.k !== 'all'; });
    var _inAll = _gsFilter !== 'all' ? gSearch(_gsQ, 'all').length : 0;      // the chip hides results that the other chips have
    panel.innerHTML =
      '<div class="gs-empty">'+svgIcon('search',24)+'<div>No results for <b>"'+esc(_gsQ)+'"</b>'+(_gsFilter !== 'all' ? ' in ' + esc(((_vis.filter(function(f){ return f.k === _gsFilter; })[0]) || {}).label || 'this list') : '')+'</div>' +
      (_inAll ? '<div class="tx-sm tx-m"><button type="button" class="link-btn" onclick="gSearchSetFilter(\'all\')">Show the ' + _inAll + (_inAll === 1 ? ' result' : ' results') + ' in All</button></div>'
              : '<div class="tx-sm tx-m">Try a different word.</div>') +
      _gsNotesHtml() + '</div>';
    return;
  }

  // Group by type
  var groups = {};
  var typeLabels = {quote:'Quotes', po:'Product Orders', customer:'Customers', bom:'BOM Manager', product:'Products', brand:'Brands', price:'Prices', bomrel:'Related'};
  var typeFilter = {quote:'quotes', po:'orders', customer:'customers', bom:'boms', product:'products', brand:'brands', price:'price', bomrel:'boms'};
  _gsResults.forEach(function(r){ if (!groups[r.type]) groups[r.type] = []; groups[r.type].push(r); });

  var html = _gsNotesHtml();
  var itemIdx = 0, shown = [];
  ['bom','quote','po','customer','product','brand','price','bomrel'].forEach(function(type) {
    if (!groups[type]) return;
    html += '<div class="gs-section">'+esc(typeLabels[type])+' ('+groups[type].length+')</div>';
    groups[type].slice(0, _gsFilter === 'all' ? 8 : 40).forEach(function(r) {      // one chip shows all of its list
      shown.push(r);
      html += '<div class="gs-item" role="option" id="gs-opt-'+itemIdx+'" aria-selected="false" data-idx="'+itemIdx+'" onclick="gSearchGo('+itemIdx+')" title="'+Safe.attr(r.title + ' | ' + r.sub)+'">'+
        '<div class="gs-ico">'+svgIcon(r.icon)+'</div>'+
        '<div class="grow">'+
          '<div class="gs-main">'+esc(r.title)+'</div>'+
          '<div class="gs-sub">'+esc(r.sub)+'</div>'+
        '</div>'+
        (r.tag?'<div class="gs-tag '+Safe.attr(r.tagClass||'')+'">'+esc(r.tag)+'</div>':'')+
      '</div>';
      itemIdx++;
    });
    if (groups[type].length > 8 && _gsFilter === 'all')
      html += '<div class="gs-more tx-sm tx-m">Showing 8 of ' + groups[type].length + '. <button type="button" class="link-btn" data-f="' + Safe.attr(typeFilter[type]) + '" onclick="gSearchSetFilter(this.dataset.f)">Show all ' + groups[type].length + ' ' + esc(typeLabels[type].toLowerCase()) + '</button></div>';
  });
  _gsResults = shown;           // index in the panel == index in _gsResults (only the first 8 per group are shown)
  panel.innerHTML = html;
}
function _gsNotesHtml() {
  return _gsNotes.length ? '<div class="gs-note tx-sm tx-m" role="note">' + _gsNotes.map(esc).join('<br>') + '</div>' : '';
}

function gSearchGo(idx) {
  var r = _gsResults[idx];
  if (!r || typeof r.action !== 'function') return;
  closeOdooSearch();            // selecting a result closes the panel
  try { r.action(); }
  catch(e) { console.error('open failed:', e); toast('That did not open. Reload the page and try again.', 8000, 'error'); }
}

// ── KEYBOARD SHORTCUTS (Esc / Ctrl+S / Ctrl+N / Ctrl+K are in _initGlobalKeys) ──
// true while something sits on top of the page: global search, command palette, notes panel, a dialog, the home menu or the login screen
function _overlayOpen() {
  function on(id, cls) { var el = document.getElementById(id); return !!el && el.classList.contains(cls || 'open'); }
  if (on('osearchOverlay') || on('osearchPanel') || on('cmd-ov') || on('qnotes-pan') || on('mo', 'on') || (typeof askOpen === 'function' && askOpen())) return true;
  if (document.body.classList.contains('o-home-open')) return true;
  var ls = document.getElementById('auth-screen');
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
    if ((e.key==='p'||e.key==='P') && _pageAllowed('price')) { e.preventDefault(); go('price'); return; }
    if (e.key === '/') { e.preventDefault(); openOdooSearch(); return; }
  }
});


// Bring older saved quotes to the current shape (idempotent, runs after every load): one lowercase status set, counters caught up with existing numbers.
function _normaliseSalesData() {
  _ensureCounters();
  DB.quotes.forEach(function(q) {
    q.status = SalesUtils.normStatus(q.status);
    if (!q.createdAt && q.savedAt) q.createdAt = q.savedAt;
  });
}

// Safe init — works whether DOM is ready or not
function loadUIPrefs() {
  try {
    /* the removed "UI Design System" preferences: forget what an older version stored */
    ['ms_sidebar','ms_uishape','ms_bstyle','ms_anim','ms_font','ms_density'].forEach(function(k){ localStorage.removeItem(k); });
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
  if (_serverMode() && typeof serverBoot === 'function') {
    /* server mode: no local user list, no session in the browser. The page shows the loading screen, asks the server whether a session
       exists, then the login screen or the home menu (js/session.js). The company data is loaded by _completeLogin. */
    loadUIPrefs();
    _applyBaseMasters();
    if (typeof _loadRecent==='function') _loadRecent();
    if (typeof _restoreSidebarState==='function') _restoreSidebarState();
    wireServerSession();                                  // progress bar + error toasts + "session ended" -> login screen (js/session.js)
    serverBoot();
  } else {
  _loadCompanies();
  _loadUsers();
  _loadSession();
  loadUIPrefs();
  loadCoFromCompany(CURRENT_COMPANY_ID);
  _applyBaseMasters();
  restoreDB();
  _seedUid();
  if (!DB.activity) DB.activity = [];
  if (typeof _loadRecent==='function') _loadRecent();
  if (typeof _restoreSidebarState==='function') _restoreSidebarState();
  _hashBusy = true; try { newQuote(true); } finally { _hashBusy = false; }      // the empty quote made at start must not replace the address asked for
  if (!CURRENT_USER) { showLoginScreen(); } else { go(_bootPage()); }
  _updateHeaderCompany();
  }
  /* the Customer boxes of steps 2 and 3 keep BLD.customerId in step with the typed name (their own handler sets BLD.customer first) */
  document.addEventListener('input', function(e){ var t=e.target; if (t && (t.id==='b-cust' || t.id==='s3-cust')) _custSyncLink(); });
  setTimeout(checkDraftRestore, 800);
  applyAutoSaveInterval();
  window.addEventListener('beforeunload', function(){if(_autoSaveDirty&&PAGE==='build')autoSaveNow();});
  _syncSideToggle();
  // Responsive nav toggle for mobile
  var navBtn  = document.getElementById('nav-toggle');
  var sideEl  = document.getElementById('side');
  if (navBtn && sideEl) {
    navBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      var open = sideEl.classList.toggle('nav-open');
      navBtn.setAttribute('aria-expanded', String(open));
      var _um = document.getElementById('user-menu');
      if (open && _um && _um.style.display === 'block') _um.style.display = 'none';      // the account menu and the drawer are never open together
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
  var n = 0, nx = function () { return String(++n); };   // a role only gets the steps for pages it may open
  var html = '<div class="dlg-scroll"><div class="flex col g3">' +
  (!_userCan('edit_profile') ? '' : htSection(nx(),'','First-Time Setup',
    'Open <b>Company Profile</b> from the menu. Fill in your company name, address, GSTIN, bank details, and upload your logo. This information prints on every quotation.',
    [['Company Name','Appears on all print headers'],['GSTIN','Printed on the quotation'],
     ['Logo','Resized automatically'],['Quote Prefix','e.g. Q, MS — prefix for quote numbers']]
  )) +
  (!_userCan('edit_masters') ? '' : htSection(nx(),'','Set Up Product Manager',
    'Go to <b>Product Manager</b>. For each Product × Brand combination, enter your landing cost. These rates auto-fill when you build BOMs.',
    [['Fill rates','Click any cell and type your rate'],['Empty cell','Product won\u2019t be auto-priced in BOM'],
     ['Search filter','Type to filter products instantly'],['Brand filter','Narrow by one brand']]
  )) +
  htSection(nx(),'','Create a Quotation',
    'Click <b>New Quote</b> in the left menu or on the Dashboard. The bar at the top of the quote shows the four steps.',
    [['Select Template','Pick BOM templates (DCDB, ACDB, etc.)'],['Configure BOM','Choose brands, adjust qty per component'],
     ['Pricing & Terms','Set box qty, freight, discount, GST'],['Review','Check, save, print the quotation']]
  ) +
  (!_userCan('edit_masters') ? '' : htSection(nx(),'','Build Custom BOM Manager',
    'Open <b>BOM Manager</b> in the left menu to create reusable box templates with custom rates.',
    [['Create','New BOM button'],['Edit','Edit button on any template'],
     ['Clone','Duplicate to start a variation'],['Use','Use in a new quote']]
  )) +
  (!_pageAllowed('customers') ? '' : htSection(nx(),'','Keep Customers',
    'Open <b>Customers</b> in the left menu. Add each customer once, then pick them on a quote.',
    [['Add','Add Customer button'],['Edit','Edit button on any customer'],
     ['Quotes','Open the quotes of a customer from the list'],['Archive','Hides a customer you no longer use (managers and admins)']]
  )) +
  htSection(nx(),'','Track Quotations',
    'In <b>Quotes</b>, update status as your deal progresses. Print, edit, or make a product order from any saved quote.',
    [['Draft','Newly created'],['Sent','Shared with customer'],
     ['Won / Lost','Mark outcome'],['Product order','Make it from a won quote']]
  ) +
  (!_pageAllowed('purchase') ? '' : htSection(nx(),'','Receive Product Orders',
    'Open <b>Product Orders</b> in the left menu. A Won quote gives one list of items to buy.',
    [['Order','Make it from a won quote in Quotes'],['Receive','Type the quantity received for each item'],
     ['Status','Pending, Partial or Complete follows the quantities'],['Print','Print PO prints the order for your supplier']]
  )) +
  '</div></div>';
  openMo('How to Use \u2014 MY SOLAR Box Estimator', html, null);
  setTimeout(function(){
    setMoSize('md');var mf=document.getElementById('mo-f');  if(mf) mf.innerHTML='<button class="btn btn-primary" onclick="closeMo()">Got it</button>';
  },30);
}

function htSection(num, ico, title, desc, rows) {
  return '<div class="o_card o_card_flush ht-sec">' +
    '<div class="card-hdr">' +
      '<span class="ht-num">' + esc(num) + '</span>' +
      '<span class="card-hdr-title grow">' + esc(title) + '</span>' +
    '</div>' +
    '<div class="card-body">' +
      '<p class="ht-desc">' + Safe.raw(desc) + '</p>' +   /* desc: constant help text that may contain <b> (callers pass literals only) */
      '<div class="gr2 g2">' +
        rows.map(function(r){
          return '<div class="ht-row">' +
            '<span class="ht-k">' + esc(r[0]) + '</span>' +
            '<span class="tx-m">' + esc(r[1]) + '</span></div>';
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
    ['Esc', 'Close search, menus and panels; clears ticked rows'],
    ['Ctrl + N', 'New Quote'],
    ['Ctrl + S', 'Save the quote or the Company Profile'],
    ['Ctrl + Z / Ctrl + Y', 'Undo / redo in the quote wizard'],
    ['Ctrl + Enter', 'Add the note (in the Notes box)'],
    ['N', 'New Quote (when you are not typing)'],
    ['P', 'Open Product Manager (when you are not typing)'],
    ['D', 'Go to dashboard (when you are not typing)'],
    ['Q', 'Go to quotes (when you are not typing)'],
  ];
  openMo('Keyboard Shortcuts',
    '<div class="flex col g2">' +
    shortcuts.filter(function(s){ return s[0] !== 'P' || _pageAllowed('price'); }).map(function(s){
      return '<div class="kbd-row">' +
        '<span>' + esc(s[1]) + '</span>' +
        '<kbd class="o_kbd_sm">' + esc(s[0]) + '</kbd>' +
      '</div>';
    }).join('') +
    '</div>',
    null
  );
  setTimeout(function(){
    setMoSize('xs');},30);
}

/* ── Quick Reference ─────────────────────────────────────────── */
function showQuickRef() {
  openMo('Quick Reference',
    '<div class="gr2 g3 dlg-scroll">' +
    [
      ['Dashboard',    ['Pipeline by status','Win rate'].concat(_activityVisible() ? ['Recent quotes and activity'] : ['Recent quotes']).concat(_userCan('view_cost') ? ['Frequent prices'] : [])],
      ['New Quote',    ['Quote with several boxes','Choose a brand for each box','Qty \u00d7 Rate' + (_userCan('view_cost') ? ' (+ margin)' : '') + ' = total','Print the quotation']],
      ['Product Manager',   ['Product \u00d7 Brand rates','Live filter','Saves when you leave a cell','Priced brands are marked']],
      ['Quotes',       ['Draft \u2192 Sent \u2192 Won or Lost','Search and stage filter','Print the quotation','Make a product order from a Won quote']],
      ['Customers',    ['Add and edit customers','Quotes and documents of each customer','Start a new quote for a customer']],
      ['Product Orders', ['One list of items per Won quote','Type the quantity received','Print the product order']],
      ['Master Table', ['Brands and products','BOM Manager builder','Categories and units','Clone and edit templates']],
      ['Company Profile', ['Logo upload','GSTIN and bank details','Default quote terms','Click Save to keep changes']],
    ].filter(function(s){      /* a person only reads about screens the role can open */
      return s[0] === 'Product Manager' ? _userCan('view_cost') : s[0] === 'Master Table' ? _userCan('edit_masters') : s[0] === 'Company Profile' ? _userCan('edit_profile') : s[0] === 'Product Orders' ? _pageAllowed('purchase') : s[0] === 'Customers' ? _pageAllowed('customers') : true;
    }).map(function(s){
      return '<div class="o_card p3">' +
        '<div class="fw6 mb2">' + esc(s[0]) + '</div>' +
        '<ul class="ref-list">' +
        s[1].map(function(item){
          return '<li>' + esc(item) + '</li>';
        }).join('') + '</ul></div>';
    }).join('') +
    '</div>',
    null
  );
  setTimeout(function(){
    setMoSize('md');},30);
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
// Chart colours and font come from the theme (--ch1..--ch14, --o-text, --o-text3, body font), so the shared Odoo palette applies.
function _chartTheme() {
  var cs = getComputedStyle(document.documentElement);
  function v(n) { return cs.getPropertyValue(n).trim() || 'currentColor'; }
  return {
    font: getComputedStyle(document.body).fontFamily || 'sans-serif',
    text: v('--o-text'), text3: v('--o-text3'), border: v('--o-border'),
    draft: v('--o-text3'), sent: v('--ch2'), won: v('--ch14'), lost: v('--ch10'), lostSoft: v('--ch9'), bar: v('--ch2')
  };
}
/* Canvas size follows the container (responsive) and the pixel ratio (sharp on HiDPI): the drawing code works in CSS pixels. */
function _chartPrep(cv, h, square) {
  var box = cv.parentNode, avail = Math.floor((box && box.clientWidth) || +cv.getAttribute('width') || 260);
  var W = Math.max(140, Math.min(avail, square ? 220 : 560)), H = h;
  var dpr = Math.max(1, Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.width = W + 'px';
  var ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx: ctx, W: W, H: H };
}
function _chartEmpty(ctx, W, H, msg) {
  var T = _chartTheme();
  ctx.fillStyle = T.text3; ctx.font = '11px ' + T.font; ctx.textAlign = 'center';
  ctx.fillText(msg, W/2, H/2);
}
function drawPipelineBar() {
  var cv = document.getElementById('cv-pipeline');
  if (!cv) return;
  var c = _chartPrep(cv, 160), ctx = c.ctx, W = c.W, H = c.H;
  var T = _chartTheme();
  var D = _dashStats();
  var statuses = ['draft','sent','won','lost'];
  var colors   = [T.draft, T.sent, T.won, T.lost];
  var labels   = ['Draft','Sent','Won','Lost'];
  var vals = statuses.map(function(s){ return D.byStatus[s].value; });
  if (!D.total) { _chartEmpty(ctx, W, H, 'No quotes yet'); return; }
  var max = Math.max.apply(null, vals) || 1;
  var gap = 8, bw = Math.floor((W-24 - gap*(statuses.length-1)) / statuses.length);
  statuses.forEach(function(s,i) {
    var bh = Math.max(2, Math.round((vals[i]/max)*(H-52)));
    var x = 12 + i*(bw+gap);
    var y = H - 24 - bh;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x,y,bw,bh,4) : ctx.rect(x,y,bw,bh);
    ctx.fill();
    ctx.fillStyle = T.text3;
    ctx.font = '500 11px ' + T.font;
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], x+bw/2, H-8);
    if (vals[i] > 0) {
      ctx.fillStyle = T.text;
      ctx.fillText('₹'+fmtK(vals[i]), x+bw/2, y-5);
    }
  });
}

function drawWinRateDonut() {
  var cv = document.getElementById('cv-donut');
  if (!cv) return;
  var c = _chartPrep(cv, 160, true), ctx = c.ctx, W = c.W, H = c.H;
  var T = _chartTheme();
  var D = _dashStats();
  var won = D.wonCount, lost = D.lostCount;
  var total = won + lost;
  var cx = W/2, cy = H/2, r = Math.min(W,H)/2 - 10;
  if (total === 0) {
    ctx.strokeStyle = T.border;
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx,cy,r-7,0,Math.PI*2); ctx.stroke();
    _chartEmpty(ctx, W, H + 8, 'No decided quotes');
    return;
  }
  var winAngle = (won/total)*Math.PI*2;
  // Lost arc
  ctx.strokeStyle = T.lostSoft; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx,cy,r-7, -Math.PI/2+winAngle, -Math.PI/2+Math.PI*2); ctx.stroke();
  // Won arc
  ctx.strokeStyle = T.won; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx,cy,r-7, -Math.PI/2, -Math.PI/2+winAngle); ctx.stroke();
  // Center text
  ctx.fillStyle = T.text; ctx.font = '500 18px ' + T.font; ctx.textAlign='center';
  ctx.fillText(Math.round((won/total)*100)+'%', cx, cy+2);
  ctx.fillStyle = T.text3; ctx.font = '11px ' + T.font;
  ctx.fillText('Win Rate', cx, cy+18);
}

/* dashboard numbers: the database's in server mode, js/sales-utils.js over the local quotes otherwise */
function _dashStats() { return (_serverMode() && typeof SrvSales !== 'undefined') ? SrvSales.dashD() : SalesUtils.dashStats(DB.quotes, SalesUtils.quotePayable, quoteMarkupBasis); }
function _monthsWon(n) { return (_serverMode() && typeof SrvSales !== 'undefined') ? SrvSales.monthsWon(n) : SalesUtils.monthlyWon(DB.quotes, SalesUtils.quotePayable, today(), n, _wonDateOf); }
function _wonDateOf(q) {
  // date the quote was won; older records without wonAt fall back to the quote date
  if (q.wonAt) return q.wonAt;
  return q.date || '';
}
function drawMonthlyBar() {
  var cv = document.getElementById('cv-monthly');
  if (!cv) return;
  var c = _chartPrep(cv, 160), ctx = c.ctx, W = c.W, H = c.H;
  var T = _chartTheme();
  var months = _monthsWon(6);
  var vals = months.map(function(m){ return m.value; });
  if (!vals.some(function(v){ return v > 0; })) { _chartEmpty(ctx, W, H, 'No won quotes yet'); return; }
  var max = Math.max.apply(null,vals)||1;
  var gap = 6, bw = Math.floor((W-20 - gap*(months.length-1))/months.length);
  months.forEach(function(mo,i){
    var bh = Math.max(2,Math.round((vals[i]/max)*(H-48)));
    var x = 10 + i*(bw+gap);
    var y = H-24-bh;
    ctx.fillStyle = vals[i]>0 ? T.bar : T.border;
    ctx.fillRect(x,y,bw,bh);
    ctx.fillStyle = T.text3; ctx.font='11px ' + T.font; ctx.textAlign='center';
    ctx.fillText(new Date(mo.year, mo.month, 1).toLocaleString('en-IN',{month:'short'}), x+bw/2, H-8);
    if (vals[i]>0) {
      ctx.fillStyle = T.text; ctx.font='500 11px ' + T.font;
      ctx.fillText(fmtK(vals[i]), x+bw/2, y-4);
    }
  });
}
/* charts follow the container when the window is resized (debounced) */
var _chartRT = null;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', function() {
    clearTimeout(_chartRT);
    _chartRT = setTimeout(function(){ if (PAGE === 'dash') { try { drawPipelineBar(); drawWinRateDonut(); drawMonthlyBar(); } catch(e){} } }, 150);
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
/* the lists failed to load: say so and offer Retry, never "nothing here yet" */
function _loadFailed() {
  if (typeof SrvSales === 'undefined' || !SrvSales.loadError) return '';
  return '<div class="o_view_nocontent o_view_nocontent_card"><div class="o_view_nocontent_title">Could not load your data</div>' +
    '<div class="o_nocontent_help">Nothing is lost: it is on the server. Check the internet connection, then try again.</div>' +
    '<button type="button" class="btn btn-primary mt3" onclick="SrvSales.retryLoad()">Retry</button></div>';
}
/* the list is narrowed by a search, a stage, the void box or a due chip */
function _qFiltered() { return !!(String(qSearch || '').trim() || (qFilter && qFilter !== 'all') || qDue || qShowVoid); }
/* Quick action "Export": the quotes the list shows when it is narrowed (this browser's data); the server file always holds every quote */
function exportQuotesList() {
  if (PAGE === 'quotes' && _qFiltered() && !_serverMode()) { exportQuotesCSV(_qList()); return; }
  exportQuotesCSV();
}
function exportQuotesCSV(only) {
  var sel = Array.isArray(only) ? only : null, src = sel || DB.quotes, nm = 'MY_SOLAR_Quotes_' + (sel ? 'selection_' : '');   // sel = the rows ticked in the bulk bar
  /* server mode: the list rows carry no cost, subtotal, tax or project columns, so ask the server for the full file */
  if (!sel && _serverMode() && window.ExportSrv && ExportSrv.canExport()) { ExportSrv.run('quotes'); return; }
  var cost = _canViewCost();
  if (_serverMode() && (!cost || sel)) {      // a list row has no subtotal, taxable or BOM count: only the figures it holds go into the file, never zeros
    downloadCSV(nm+today()+'.csv', [['Quote No','Customer','Project','Site','Date','Status','Freight','Discount','GST','Payable','Saved At']].concat(src.map(function(q){
      return [q.qno, q.customer||'', q.project||'', q.site||'', q.date||'', q.status||'', q.freight||0, q.discAmt||0, q.gstAmt||0, SalesUtils.quotePayable(q), q.savedAt||''];
    })));
    toast('Exported '+src.length+' quote'+(src.length===1?'':'s')); return;
  }
  /* every money column on its own: subtotal, freight, other, discount, taxable, GST, round-off, payable (QA 2, Q2-L13) */
  var head = ['Quote No','Customer','Project','Site','Date','Status'].concat(cost?['Cost']:[]).concat(SalesUtils.QUOTE_CSV_MONEY).concat(cost?['Margin%']:[]).concat(['Saved At','BOMs','Void reason']);
  var rows = [head];
  src.forEach(function(q){
    rows.push([q.qno, q.customer||'', q.project||'', q.site||'', q.date||'', q.status||''].concat(cost?[q.cost||0]:[])
      .concat(SalesUtils.quoteCsvMoney(q, SalesUtils.quotePayable(q))).concat(cost?[q.margin||0]:[]).concat([q.savedAt||'', (q.boms ? q.boms.length : (q.nBoms||0)), q.voidReason||'']));
  });
  downloadCSV(nm+today()+'.csv', rows);
  toast('Exported '+src.length+' quote'+(src.length===1?'':'s'));
}

function exportPurchaseCSV() {
  if (!_needPage('purchase')) return;
  if (!_canViewCost()) { toast('Product order rates are for admin / manager only', 'warning'); return; }
  var rows = [['Quote No','Customer','Date','Items','Total ₹','PO No','Status']];
  DB.purchases.forEach(function(p){
    if (p.void) return;
    var tc = round2(p.items.reduce(function(s,i){return s+round2((+i.qty||0)*(+(i.pRate!==undefined?i.pRate:i.rate)||0));},0));   // each line rounded, then added (QA 2, Q2-L8)
    rows.push([p.qno,p.customer||'',p.date,p.items.length,tc,p.no||'',_purStatus(p)]);
  });
  downloadCSV('MY_SOLAR_Purchases_'+today()+'.csv', rows);
  toast('Product orders exported');
}


/* ── 4. QUOTE EXPIRY ALERTS ───────────────────────────────── */
// Days left on a quote's validity: 0 = last valid day, negative = expired, null = unknown.
// '30 Days', '2 Weeks', '1 Month' or a plain number of days are all understood (see SalesUtils.parseValidityDays).
function quoteExpireDays(q) {
  if (!q) return null;
  return SalesUtils.daysLeft(q.date, q.validity, today());
}

function _quoteIsClosed(q) { return q.status === 'won' || q.status === 'lost' || q.status === 'void'; }

function expiryBadge(q) {
  if (_quoteIsClosed(q)) return '';
  var d = quoteExpireDays(q);
  if (d === null) return '';
  if (d < 0)  return '<span class="badge badge-danger">Expired</span>';
  if (d === 0) return '<span class="badge badge-danger">Expires today</span>';
  if (d <= 3) return '<span class="badge badge-danger">Expires in '+Safe.num(d,0)+'d</span>';
  if (d <= 7) return '<span class="badge badge-primary">'+Safe.num(d,0)+'d left</span>';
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
  _shareQid = q.id;
  if (q.status === 'void') { toast('This quote is void and cannot be shared. Use Clone to make a new one.', 5000, 'warning'); return; }
  var expiring = expiryBadge(q);
  var msg =
    '*Quotation from ' + (CO.name||'MY SOLAR') + '*\n\n' +
    'Quote No: ' + q.qno + '\n' +
    (q.customer ? 'Customer: ' + q.customer + '\n' : '') +
    (q.project ? 'Project: ' + q.project + '\n' : '') +
    'Date: '     + fmtDate(q.date) + '\n' +
    (q.validity ? 'Validity: ' + q.validity + '\n' : '') + '\n' +
    'Net payable: \u20b9' + fmtm(SalesUtils.quotePayable(q)) + (q.discount?' ('+(q.discType==='amount'?'₹'+fmtm(q.discount):q.discount+'%')+' discount)':'') + '\n\n' +
    (q.terms ? 'Terms: ' + q.terms + '\n\n' : '') +
    'Please confirm your order.\n' +
    (CO.phone ? 'For queries, call: ' + CO.phone + '\n' : '') +
    (CO.email ? 'Email: ' + CO.email : '');

  var to = _shareTo(q);
  openMo('Share quote ' + q.qno,
    '<div class="flex col g3">' + _profileGapLine() +
    (to.phone || to.email ? '<div class="tx-sm tx-m">To: ' + esc([q.customer, to.phone, to.email].filter(Boolean).join(' · ')) + '</div>' : '') +
    (expiring ? '<div>' + expiring + '</div>' : '') +
    '<textarea id="share-msg" class="share-msg" rows="12">'+
      esc(msg) + '</textarea>' +
    '<div class="flex g2">' +
      '<button type="button" class="btn btn-primary grow" data-to="' + esc(to.wa) + '" onclick="shareViaWhatsApp(this.dataset.to)">'+
        svgIcon('chat') + 'WhatsApp</button>' +
      '<button type="button" class="btn btn-secondary grow" data-qno="' + esc(q.qno) + '" data-cust="' + esc(q.customer||'') + '" data-to="' + esc(to.email) + '" onclick="shareViaEmail(this.dataset.qno,this.dataset.cust,this.dataset.to)">'+
        svgIcon('mail') + 'Email</button>' +
      '<button type="button" class="btn btn-secondary grow" onclick="copyShareMsg()">'+
        svgIcon('clone') + 'Copy</button>' +
    '</div>' +
    '<div class="tx-xs tx-m">This message has the total only. To send the full quote, use Print / Save PDF from the quotes list and attach the file.' +
      (q.status === 'draft' && (_canSalesAdmin() || _serverMode()) ? ' The quote is marked as Sent when you press WhatsApp, Email or Copy.' + (_canSalesAdmin() ? '' : ' After this only a manager or administrator can change the quote.') + '<span id="share-sent-note"></span>' : '') +
      (to.wa ? '' : ' This customer has no phone number saved, so WhatsApp will ask you to choose who to send it to.') + '</div>' +
    '</div>',
    null
  );
  setTimeout(function(){ setMoSize('sm');},30);
}

/* who the quote goes to, from the customer record the quote is linked to; blank when there is none */
function _shareTo(q) {
  var c = (q.customerId != null && q.customerId !== '') ? _byId(DB.customers || [], q.customerId) : null;
  var phone = String((c && c.phone) || '').trim(), email = String((c && c.email) || '').trim();
  var d = phone.replace(/\D/g, '');
  if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
  var wa = d.length === 10 ? '91' + d : (d.length === 12 && d.slice(0, 2) === '91' ? d : '');
  return { phone: wa ? phone : '', wa: wa, email: /^[^\s@?&#,;]+@[^\s@?&#,;]+$/.test(email) ? email : '' };
}

function shareViaWhatsApp(to) {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  var text = encodeURIComponent(msg.value);
  var w = window.open('https://wa.me/'+String(to||'').replace(/\D/g,'')+'?text='+text, '_blank');   // REVIEW-accepted: fixed https origin, the message is encodeURIComponent()'d
  if (w) _qShareSent();
  else toast('WhatsApp did not open: the browser blocked the new window. Allow pop-ups for this site, or press Copy. The quote is not marked as Sent.', 7000, 'warning');
}

function shareViaEmail(qno, customer, to) {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  var subject = encodeURIComponent('Quotation ' + qno + ' from ' + (CO.name||'MY SOLAR'));
  var body = encodeURIComponent(msg.value);
  window.location.href = 'mailto:'+encodeURIComponent(to||'').replace(/%40/g,'@')+'?subject='+subject+'&body='+body;   // REVIEW-accepted: fixed mailto: scheme, subject and body are encodeURIComponent()'d
  _qShareSent();
}

function copyShareMsg() {
  var msg = document.getElementById('share-msg');
  if (!msg) return;
  msg.select();
  var done = function () { toast('Message copied to clipboard'); _qShareSent(); };
  var failed = function () { toast('Could not copy. The text is selected: press Ctrl+C to copy it. The quote is not marked as Sent.', 7000, 'warning'); };
  var copied = false;
  try { copied = !!document.execCommand('copy'); } catch (e) { copied = false; }
  if (copied) { done(); return; }
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg.value).then(done, failed);
  else failed();
}

/* ── 7. EXPIRY ALERT on Dashboard ────────────────────────── */
function rExpiryAlerts() {
  var exp = getExpiringQuotes();
  if (!exp.length) return '';
  return '<div class="alert alert-danger mb4" role="status">' +
    '<div class="flex ic g2 mb2 text-danger">'+svgIcon('alert',18)+
    '<span class="fw6">' + exp.length + ' Quote' + (exp.length>1?'s':'')+
    ' expiring soon</span></div>' +
    '<div class="flex col g1">' +
    exp.slice(0,5).map(function(q){
      var d = quoteExpireDays(q);
      return '<div class="flex ic jb tx-sm">'+
        '<span class="fw6">'+esc(q.qno)+' \u2014 '+esc(q.customer||'\u2014')+'</span>'+
        '<span class="text-danger fw6">'+(d===0?'Expires today':Safe.num(d,0)+'d left')+'</span>'+
      '</div>';
    }).join('') +
    (exp.length>5?'<div class="tx-xs tx-m">\u2026and '+(exp.length-5)+' more</div>':'')+
    '</div></div>';
}

/* ── 8. ACTIVITY LOG (enhanced) ──────────────────────────── */
/* the activity log is for admin and manager when the server holds it (the server sends this role nothing) */
function _activityVisible() { return !(_serverMode() && !_canSalesAdmin()); }
function rActivityLog() {
  if (!_activityVisible()) return '<div class="tx-sm tx-m tx-c p4">The activity log is for admin and manager only.</div>';   // the server sends this role nothing
  if (!DB.activity.length) return '<div class="tx-sm tx-m tx-c p4">No activity yet</div>';
  return '<input id="act-q" class="lh-search mb3" type="search" aria-label="Search the activity log" placeholder="Search the activity shown here…" value="'+esc(_actQ)+'" oninput="actLogFilter(this.value)" autocomplete="off" spellcheck="false">'+
    '<div id="act-list" aria-live="polite" style="min-height:300px;max-height:60vh;overflow-y:auto">'+_actListHtml(_actQ)+'</div>';      // a fixed height: the dialog does not jump while searching
}
var _actQ = '';      // the text typed in the Activity log search box (only the rows already loaded are searched)
function actLogFilter(v) {
  _actQ = String(v == null ? '' : v);
  var el = document.getElementById('act-list'); if (el) el.innerHTML = Safe.raw(_actListHtml(_actQ));
}
/* the entries of the Activity log, a heading for each day; q narrows them (message, person, time) */
function _actListHtml(q) {
  var needle = String(q || '').toLowerCase().trim(), lastDay = null, n = 0;
  var rows = (_serverMode() ? DB.activity : DB.activity.slice(0,100)).map(function(a, i) {
      var am = String(a && a.msg != null ? a.msg : '');          // imported data: always text
      var line = SalesUtils.logLine(a);
      if (needle && (am + ' ' + line).toLowerCase().indexOf(needle) < 0) return '';
      n++;
      var when = _actWhen(a, line), day = when.day;
      var head = day && day !== lastDay ? '<div class="fw6 tx-sm mt3 mb2">'+esc(day)+'</div>' : '';       // the day once as a heading, only the time on each row
      lastDay = day;
      var dotCls = am.includes('saved')||am.includes('Quote') ? 'dot-a' :
          am.includes('Purchase') || am.includes('Product order') ? 'dot-t' :
          (am.includes('Margin')||am.includes('Margin')) ? 'dot-p' : 'dot-n';
      return head + '<div class="act-item">' +
        '<span class="act-dot '+dotCls+'"></span>'+
        '<div class="grow">'+
          '<div class="act-msg fw6">'+esc(_actStatusWords(am))+'</div>'+
          '<div class="tx-xs tx-m">'+esc(when.rest)+'</div>'+
        '</div></div>';
    }).join('');
  return n ? '<div class="flex col">' + rows + '</div>' : '<div class="tx-sm tx-m tx-c p4">No activity matches your search.</div>';
}
/* day (company date format) and the line under a row (time and person): from the ISO time of new entries, else from the text stored with older ones */
function _actWhen(a, line) {
  var iso = a && a.at ? new Date(a.at) : null;
  if (iso && !isNaN(iso.getTime())) {
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var dayIso = iso.getFullYear() + '-' + p2(iso.getMonth() + 1) + '-' + p2(iso.getDate());
    return { day: fmtDate(dayIso), rest: p2(iso.getHours()) + ':' + p2(iso.getMinutes()) + (a.by ? ' · ' + a.by : '') };
  }
  var dm = /^(.*?\d{4})(?!\d)[,\s]*(.*)$/.exec(String(line));
  return dm ? { day: dm[1], rest: dm[2] } : { day: '', rest: String(line) };
}
/* "draft to void" in an entry reads "Draft to Void", like the status words on the screens */
function _actStatusWords(msg) {
  var st = /\b(draft|sent|won|lost|void)( to )(draft|sent|won|lost|void)\b/gi;
  var tc = function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); };
  return String(msg).replace(st, function (m, a, mid, b) { return tc(a) + mid + tc(b); });
}

function showActivityLog() {
  if (_serverMode() && typeof SrvSales !== 'undefined') { SrvSales.loadActivity().then(_showActivityNow, _showActivityFailed); return; }
  _showActivityNow();
}
function _showActivityNow() {
  _actQ = '';
  openMo('Activity Log', rActivityLog(), null);
  setTimeout(function(){ setMoSize('sm'); _activityFooter(); },30);
}
function _activityFooter() {
  var more = _serverMode() && typeof SrvSales !== 'undefined' && DB.activity.length < SrvSales.activityTotal;
  var mf=document.getElementById('mo-f'); if(mf) mf.innerHTML=(more?'<button class="btn btn-secondary" onclick="loadMoreActivity()">Load more</button>':'')+(_isAdmin()&&!_serverMode()?'<button class="btn btn-secondary" onclick="clearActivityLog()">Clear</button>':'')+'<button class="btn btn-secondary" onclick="closeMo()">Close</button>';
}
function loadMoreActivity() {
  SrvSales.loadActivity(true).then(function () {
    if (document.getElementById('mo-h').textContent !== 'Activity Log') return;      // another dialog is open by now
    document.getElementById('mo-b').innerHTML = Safe.raw(rActivityLog()); _activityFooter();
  }, function () { /* the store showed the error; the button stays for another try */ });
}
function _showActivityFailed(e) {
  if (e && (e.sessionEnded || e.kind === 'mustchange' || e.name === 'SupersededError')) return;   // these have their own screen
  var why = (e && typeof Store !== 'undefined' && Store.messageFor) ? Store.messageFor(e) : 'Check your connection and try again.';
  openMo('Activity Log', '<div class="tx-sm tx-c p4" role="alert">The activity log could not be loaded. ' + esc(why) + '</div>', null);
  setTimeout(function(){
    setMoSize('sm');
    var mf=document.getElementById('mo-f'); if(mf) mf.innerHTML='<button class="btn btn-primary" onclick="showActivityLog()">Retry</button><button class="btn btn-secondary" onclick="closeMo()">Close</button>';
  },30);
}
/* Only an administrator may clear the log (QA 2, Q2-M6); the clearing itself is the first entry of the new log. */
function clearActivityLog() {
  if (!_isAdmin()) { toast('Only an administrator can clear the activity log', 'warning'); return; }
  var n = (DB.activity || []).length;
  var doClear = function(){
    DB.activity = [];
    log('Activity log cleared (' + n + ' entries)');
    persistDB();
    closeMo();
    toast('Activity log cleared');
  };
  if (n) askConfirm('Clear the whole activity log (' + n + ' entries)? This cannot be undone.', {title:'Clear activity log', okLabel:'Clear log', danger:true}, doClear);
  else doClear();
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
  {ico:'',  label:'New Quote',             sub:'Start a new quote wizard',        key:'N',  perm:'quote', run:function(){ newQuote(); }},
  {ico:'', label:'Quotes',                 sub:'All quotes',                      key:'Q',  page:'quotes',    run:function(){ go('quotes'); }},
  {ico:'', label:'Dashboard',              sub:'Totals, pipeline and charts',     key:'D',  page:'dash',      run:function(){ go('dash'); }},
  {ico:'', label:'Customers',              sub:'Customer database',               key:'',   page:'customers', run:function(){ go('customers'); }},
  {ico:'', label:'Product Orders',         sub:'Components to buy for won quotes', key:'',   page:'purchase',  run:function(){ go('purchase'); }},
  {ico:'', label:'Product Manager',             sub:'Rates by brand and product',      key:'P',  page:'price', perm:'view_cost', run:function(){ go('price'); }},
  {ico:'',  label:'Master Table',      sub:'Products, brands, categories, units', key:'',   page:'masters',   run:function(){ openMasterTable(); }},
  {ico:'',  label:'BOM Manager',     sub:'Ready-made box templates',        key:'',   page:'masters',   run:function(){ openBomTemplates(); }},
  {ico:'',  label:'Kit Manager',     sub:'Sets of BOMs',                    key:'',   page:'masters',   run:function(){ openKitManager(); }},
  {ico:'', label:'Company Profile',        sub:'Logo, address, defaults',         key:'',   page:'profile', perm:'edit_profile', run:function(){ go('profile'); }},
  {ico:'', label:'Cost breakdown',         sub:'Cost of the BOM you are editing', key:'',   when:'build', perm:'view_cost', run:function(){ showBomBreakdownForQuote(BLD.activeBom); }},
  {ico:'', label:'Save quote',             sub:'Save the open quote',             key:'Ctrl+S', when:'build', perm:'quote', run:function(){ saveQuote(); }},
  {ico:'',  label:'Print / PDF',           sub:'Print or save the open quote',    key:'',   when:'build', perm:'quote', run:function(){ printWithBOMSelector(); }},
  {ico:'',  label:'Export quotes (CSV)',    sub:'Download all quotes',             key:'',   page:'quotes',    run:function(){ exportQuotesCSV(); }},
  {ico:'',  label:'Export prices (CSV)',    sub:'Download Product Manager',         key:'',   page:'price', perm:'view_cost', run:function(){ exportPriceCSV(); }},
  {ico:'', label:'Activity Log',           sub:'See recent actions',              key:'',   ok:function(){ return _activityVisible(); }, run:function(){ showActivityLog(); }},
  {ico:'', label:'Search',                 sub:'Quotes, orders, customers, products', key:'/', run:function(){ openOdooSearch(); }},
  {ico:'', label:'Help guide',             sub:'How to use the app',              key:'',   run:function(){ showHowTo(); }},
  {ico:'', label:'Keyboard shortcuts',    sub:'Keys and what they do',           key:'',   run:function(){ showKeyboardShortcuts(); }},
];
/* An entry is offered only when the role may open its page (page) and holds its permission (perm): the same rules as go() and the buttons. */
function _cmdAllowed(a) {
  if (!a) return false;
  if (a.page && !_pageAllowed(a.page)) return false;
  if (a.perm && !_userCan(a.perm)) return false;
  if (a.ok && !a.ok()) return false;
  return true;
}

function openCmdPal() {
  var pal = document.getElementById('cmd-ov');
  var inp = document.getElementById('cmd-input');
  if (!pal) return;
  _cmdOpen = true;
  _cmdIdx = -1;
  if (inp) inp.value = '';                 // a palette opened again starts empty, not with the last words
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
/* palette entries show an icon (Q4-23), looked up by label so the entries table stays untouched */
var _CMD_ICON = {'New Quote':'plus','Quotes':'doc','Dashboard':'chart','Customers':'customer','Product Orders':'cart','Product Manager':'rupee','Master Table':'box','BOM Manager':'box','Kit Manager':'box',
  'Company Profile':'home','Cost breakdown':'box','Save quote':'save','Print / PDF':'print','Export quotes (CSV)':'download','Export prices (CSV)':'download',
  'Search':'search','Activity Log':'activity','Help guide':'book','Keyboard shortcuts':'keyboard'};
function renderCmdResults(q) {
  var el = document.getElementById('cmd-results');
  if (!el) return;
  q = String(q == null ? '' : q).toLowerCase().trim();
  _cmdItems = [];
  var matched = [];

  var allowed = CMD_ACTIONS.filter(function(a){ return _cmdAllowed(a) && (a.when !== 'build' || PAGE === 'build'); });     // entries the role may not use are never offered (QA 2, Q2-H2); Save, Print and Cost breakdown only while a quote is open
  if (!q) {
    matched = allowed;
  } else {
    matched = allowed.filter(function(a) {
      return String(a.label || '').toLowerCase().includes(q) || String(a.sub || '').toLowerCase().includes(q);
    });
    // Also search quotes: the id is captured as data in the closure, it is never written into code or markup
    var qMatches = DB.quotes.filter(function(qo) {
      return [qo.qno, qo.customer, qo.project].filter(Boolean).join(' ').toLowerCase().includes(q);   // a missing customer is not the text "undefined"
    }).slice(0, 4).map(function(qo) {
      var qid = qo.id;
      return {ico:'', quote:true, label: qo.qno + ' — ' + (qo.customer||'No customer'),
              sub: '₹' + fmt(SalesUtils.quotePayable(qo)) + ' · ' + qo.status, key:'', run: function(){ openQuote(qid); }};
    });
    matched = matched.concat(qMatches);
  }
  if (!matched.length) {
    el.innerHTML = '<div id="cmd-empty">No results for "' + esc(q) + '"</div>';
    _cmdItems = [];
    return;
  }
  _cmdItems = matched;
  el.innerHTML = (q ? '' : '<div class="cmd-section">Quick actions</div>') +
    matched.map(function(a, i) {
      return '<div class="cmd-item' + (i===_cmdIdx?' active':'') + '" data-idx="'+i+'" onclick="execCmdItem('+i+')">'+
        '<div class="cmd-ico2">'+svgIcon(Object.prototype.hasOwnProperty.call(_CMD_ICON,a.label)?_CMD_ICON[a.label]:(a.quote?'doc':'search'),16)+'</div>'+
        '<div class="grow">'+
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
  setTimeout(function() { try { action.run(); } catch(e) { console.error('command failed:', e); toast('That command did not run. Reload the page and try again.', 8000, 'error'); } }, 60);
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
/* the small dot at the bottom left: its own words, idle unless a draft is really being saved */
function _asDot(cls) {
  var d = document.getElementById('autosave-dot'); if (!d) return;
  d.className = cls || '';
  var t = cls === 'saving' ? 'Autosave: saving the draft' : cls === 'saved' ? 'Autosave: draft saved' : 'Autosave: nothing to save';
  d.title = t; d.setAttribute('aria-label', t);
}
function _asText(t) { var e = document.getElementById('autosave-txt'); if (e) e.textContent = t; }
function autoSaveNow() {
  if (!BLD || !BLD.boms || !BLD.boms.some(function(b){ return (b.items||[]).length > 0; })) { _asDot(''); if (typeof PAGE !== 'undefined' && PAGE === 'build') _asText('Draft not saved yet: add at least one item'); return false; }
  if (!_bldDirty()) { _asDot(''); _asText(''); return false; }
  if (BLD._cid && BLD._cid !== CURRENT_COMPANY_ID) { _asDot(''); return false; }
  try {
    var _dts = new Date().toISOString();
    localStorage.setItem(_ckey('draft'), JSON.stringify({bld: BLD, ts: _dts}));
    if (_serverMode() && typeof SrvSales !== 'undefined') SrvSales.saveDraftNow(false, _dts);
    _asDot('saved'); setTimeout(function(){ _asDot(''); }, 2000);
    _autoSaveDirty = false;
    _asText('Draft saved ' + new Date().toTimeString().slice(0, 5));
    return true;
  } catch(e) { console.error('autoSave failed:', e); _asDot(''); _asText('Draft not saved: this computer storage is full or blocked'); return false; }
}
function autoSaveSchedule() {
  if (typeof PAGE !== 'undefined' && PAGE !== 'build') return;
  _autoSaveDirty = true;
  _asText('Saving draft…');
  _asDot('saving');
  clearTimeout(_autoSaveT);
  _autoSaveT = setTimeout(autoSaveNow, 3000);
}
function autoSaveClear() {
  _asText('');
  clearTimeout(_autoSaveT); _autoSaveDirty = false;      // a pending autosave of the discarded estimate must not fire later
  try { localStorage.removeItem(_ckey('draft')); } catch(e) {}
  if (_serverMode() && typeof SrvSales !== 'undefined') SrvSales.dropDrafts();
  _asDot('');
}
// "Unsaved draft found" dialog: shown once per page load, only when an autosaved draft is newer than the
// last save of the same quote and holds real work. (The old prompt used the removed #toast element.)
var _draftChecked = false;
var _draftPending = null;
function checkDraftRestore() {
  if (_draftChecked) return;
  if (!CURRENT_USER) return;            // login screen is showing; _completeLogin calls this again
  _draftChecked = true;
  var local = null;
  try { var raw = localStorage.getItem(_ckey('draft')); if (raw) local = Safe.parseJSON(raw, null); } catch(e) {}
  if (_serverMode() && typeof SrvSales !== 'undefined') SrvSales.readDraft(local, _offerDraft); else _offerDraft(local);
}
function _offerDraft(d) {
  try {
    if (!d) return;
    var hasItems = d && d.bld && Array.isArray(d.bld.boms) && d.bld.boms.some(function(b){ return (b.items||[]).length > 0; });
    if (!hasItems) { autoSaveClear(); return; }
    /* an estimate typed in another company never shows here (its customer, prices and ids belong to that company); it is left alone */
    if (d.bld._cid !== undefined && d.bld._cid !== null && String(d.bld._cid) !== String(CURRENT_COMPANY_ID)) return;
    var dt = new Date(d.ts);
    if (isNaN(dt)) { autoSaveClear(); return; }
    // newer than the last save? (a draft of a quote that was saved afterwards is stale)
    var saved = d.bld._origId ? _byId(DB.quotes, d.bld._origId) : null;
    var movedOn = false;
    if (saved && saved._v !== undefined && saved._v !== null) {      // server quote: its times are the SERVER's clock, d.ts is this PC's. Compare revisions, never delete.
      movedOn = String(d.bld._v || '') !== String(saved._v);
    } else if (saved && String(saved.updatedAt || saved.savedAt || '') >= String(d.ts)) { autoSaveClear(); return; }   // local mode: both times are this PC's
    if (_bldDirty()) return;             // the user already started something new
    var mins = Math.round((Date.now() - dt.getTime()) / 60000);
    var label;
    if (mins < 1)         label = 'just now';
    else if (mins < 60)   label = mins + ' min ago';
    else if (mins < 1440) label = Math.round(mins/60) + ' h ago';
    else if (mins < 10080)label = Math.round(mins/1440) + ' days ago';
    else                  label = Math.round(mins/10080) + ' weeks ago';
    _draftPending = d;
    var nItems = d.bld.boms.reduce(function(n,b){ return n + (b.items||[]).length; }, 0);
    openMo('Unsaved draft found',
      '<div class="dlg-text">A quote you were working on was not saved ('+esc(label)+').<br>'+
      '<b>'+esc(d.bld.qno||'New quote')+'</b>'+(d.bld.customer?' \u2014 '+esc(d.bld.customer):'')+' \u00b7 '+Safe.num(d.bld.boms.length,0)+' BOM'+(d.bld.boms.length!==1?'s':'')+', '+Safe.num(nItems,0)+' item'+(nItems!==1?'s':'')+'.<br>'+
      (movedOn ? '<b>This quote was saved after this draft was typed.</b> Restoring brings your typed version back.<br>' : '')+
      '<span class="tx-m">Restore it, or discard it and start fresh.</span></div>', null);
    _moFooter('<button class="btn btn-secondary" onclick="discardDraft()">Discard</button><button class="btn btn-primary" onclick="restoreDraft()">Restore draft</button>');
  } catch(e) { console.warn('draft check failed:', e.message); }
}
function restoreDraft() {
  try {
    var d = _draftPending;
    if (!d) { var raw = localStorage.getItem(_ckey('draft')); d = raw ? Safe.parseJSON(raw, null) : null; }
    _draftPending = null;
    if (!d) { closeMo(); return; }
    if (!d.bld || typeof d.bld !== 'object' || !Array.isArray(d.bld.boms)) { closeMo(); return; }
    _confirmDiscardBld('restore the saved draft', function(){      // (clears the autosave slot of the estimate that was discarded)
      try {
        closeMo();
        undoReset();
        BLD = Safe.clean(d.bld);             // plain data copy without __proto__ / constructor / prototype keys
        BLD._cid = CURRENT_COMPANY_ID;       // the draft slot is per company, so this is its company
        _bldBase = null;                     // restored work counts as unsaved changes
        autoSaveNow();                       // the restored estimate keeps its own draft slot until it is saved
        go('build');
        toast('Draft restored');
      } catch(e) { toast('The draft could not be restored. Reload and try again, or start a new quote.', 8000, 'error'); }
    });
  } catch(e) { toast('The draft could not be restored. Reload and try again, or start a new quote.', 8000, 'error'); }
}
function discardDraft() {
  _draftPending = null;
  autoSaveClear();
  closeMo();
  toast('Draft discarded');
}

/* ═══════════════════════════════════════════════════════
   QUOTE NOTES
═══════════════════════════════════════════════════════ */
var _notesQid = null;

var _notesOpener = null;      // the control that opened the Notes panel: the focus goes back to it when the panel closes
function openNotes(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  _notesOpener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  if (_serverMode()) { SrvSales.openNotes(qid); return; }
  _notesQid = q.id;
  q.notes = q.notes || [];
  var pan = document.getElementById('qnotes-pan');
  if (!pan) return;
  pan.classList.add('open');
  renderNotes(q);
}
function closeNotes() {
  var pan = document.getElementById('qnotes-pan');
  var wasOpen = !!(pan && pan.classList.contains('open')), qid = _notesQid;
  if (pan) pan.classList.remove('open');
  _notesQid = null;
  if (wasOpen) {                                    // the focus returns to the Notes icon (found again by its quote when the row was redrawn)
    var op = _notesOpener; _notesOpener = null;
    if (!(op && op.isConnected && op.focus) && qid != null && document.querySelector) op = document.querySelector('button[data-id="' + String(qid).replace(/["']/g, '') + '"][aria-label="Notes"]');
    if (op && op.focus) op.focus();
  }
}
function renderNotes(q) {
  var body = document.getElementById('qnotes-body');
  if (!body) return;
  var title = document.getElementById('qnotes-title');
  if (title) title.textContent = q.qno + ' — Notes';
  var ta = document.getElementById('note-text');     // unsent text belongs to one quote: never carry it to another
  if (ta && ta.dataset && ta.dataset.qid !== String(q.id)) { ta.value = ''; ta.dataset.qid = String(q.id); _noteCount(); }
  var notes = q.notes || [];
  if (!notes.length) {
    body.innerHTML = '<div class="tx-sm tx-m tx-c p4">No notes yet.<br>Add the first note below. A reason for Lost is also kept here as a note.</div>';
    return;
  }
  body.innerHTML = notes.map(function(n, i) {
    return '<div class="note-item">' +
      '<div class="note-txt">' + esc(n.text) + '</div>' +
      '<div class="note-ts">' + esc(n.author||'You') + ' · ' + fmtDateTime(n.ts) + '</div>' +
      '<button type="button" class="note-del" onclick="askDeleteNote('+i+')" title="Delete note" aria-label="Delete note">'+svgIcon('trash',15)+'</button>' +
    '</div>';
  }).join('');
}
function askDeleteNote(idx) {
  var qid = _notesQid;
  confirmDel('Delete this note?', function () { if (_eqId(_notesQid, qid)) deleteNote(idx); }, { title: 'Delete note' });
}
function deleteNote(idx) {
  if(!_notesQid) return;
  var q=_byId(DB.quotes,_notesQid);
  if(!q||!q.notes) return;
  if (_serverMode()) { SrvSales.deleteNote(q, idx); return; }
  q.notes.splice(idx,1);
  q.updatedAt=_nowIso();
  persistDB();
  renderNotes(q);
}
/* the note box holds 2000 characters: show how many are left */
function _noteCount() {
  var ta = document.getElementById('note-text'), c = document.getElementById('note-count');
  if (ta && c) c.textContent = (2000 - ta.value.length) + ' characters left';
  var ab = document.getElementById('note-add'); if (ab && ta) ab.disabled = !ta.value.trim();      // Add Note works only when there is something to add
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('input', function (e) { if (e.target && e.target.id === 'note-text') _noteCount(); });
function addNote() {
  var ta = document.getElementById('note-text');
  if (!ta || !ta.value.trim() || !_notesQid) return;
  var q = _byId(DB.quotes,_notesQid);
  if (!q) return;
  if (_serverMode()) { var _nt = ta.value.trim().slice(0, 2000); ta.value = ''; _noteCount(); SrvSales.addNote(q, _nt); return; }
  q.notes = q.notes || [];
  q.notes.unshift({text: ta.value.trim(), ts: new Date().toISOString(), author: _userName()});
  q.updatedAt = _nowIso();
  ta.value = ''; _noteCount();
  persistDB();
  renderNotes(q);
  log('Note added to ' + q.qno);
}

/* ═══════════════════════════════════════════════════════
   MARGIN OPTIMIZER
═══════════════════════════════════════════════════════ */
/* Numbers of the optimizer: the SAME function as every other screen (computeTotals), with the default markup replaced by m.
   BOMs / items that carry their own markup keep it, so the slider moves only the rest. */
function moCalc(m) {
  var o = totalsOpts(BLD); o.defaultMarkup = m;
  var T = computeTotals(bomsForTotals(BLD.boms), o);
  return { cost: T.cost, sell: T.subtotal, profit: round2(T.subtotal - T.cost), payable: T.payable };
}
/* "n of m BOMs have their own markup" (and rows with one) - the slider does not move those */
function moOwnMarkupNote() {
  var boms = (BLD && BLD.boms) || [], own = [], rows = 0;
  boms.forEach(function (b) {
    if (numOr(b.margin, null) !== null) own.push(b.name || 'BOM');
    (b.items || []).forEach(function (it) { if (numOr(it.mr, null) !== null) rows++; });
  });
  if (!own.length && !rows) return '';
  return (own.length ? own.length + ' of ' + boms.length + ' BOM' + (boms.length === 1 ? ' has' : 's have') + ' its own margin (' + own.join(', ') + ')' : '') +
    (own.length && rows ? ' and ' : '') + (rows ? rows + ' row' + (rows === 1 ? ' has' : 's have') + ' its own margin' : '') +
    ': the slider does not change ' + (own.length + rows === 1 ? 'that one' : 'those') + '.';
}
var _moStart = 0, _moTouched = false;
function showMarginOptimizer() {
  if (!_userCan('view_cost')) { toast('Margin is set by admin or manager', 'warning'); return; }
  if (!BLD || !BLD.boms || !BLD.boms.length) { toast('No BOM loaded'); return; }
  var presets = [15, 20, 25, 30, 35, 40];
  var start = Math.max(0, Math.min(100, numOr(BLD.margin, coMarkupDefault())));
  _moStart = numOr(BLD.margin, coMarkupDefault()); _moTouched = false;
  var now = moCalc(start), note = moOwnMarkupNote();

  var body =
    '<div class="mb4">' +
      '<div class="tx-sm tx-m mb1">Cost Base: <span class="amt fw6 tx-body">\u20b9'+fmtm(now.cost)+'</span></div>' +
      '<div class="tx-sm tx-m">Current Markup: <span class="amt fw6 text-primary" id="mo-cur-m">'+Safe.num(_moStart,0)+'%</span>  \u20b9<span class="amt" id="mo-cur-s">'+fmtm(now.sell)+'</span></div>' +
    '</div>' +
    (note ? '<div class="alert alert-info mb3 tx-sm">'+Safe.esc(note)+'</div>' : '') +
    '<div class="mb4">' +
      '<div class="flex ic jb mb2">' +
        '<label class="form-label mb0" for="mo-slider">Target Margin % (on cost)</label>' +
        '<span class="amt badge badge-success" id="mo-pct">'+Safe.num(start,0)+'%</span>' +
      '</div>' +
      '<input type="range" class="w-full rng" min="0" max="100" step="0.5" value="'+Safe.num(start,0)+'" id="mo-slider" oninput="updateMO(this.value)">' +
      '<div class="flex jb tx-xs tx-m mt1"><span>0%</span><span>100%</span></div>' +
    '</div>' +
    '<div class="flex g2 wrap mb4">' +
    presets.map(function(p) {
      return '<button type="button" class="btn btn-secondary grow" onclick="document.getElementById(\'mo-slider\').value='+Safe.num(p,0)+';updateMO('+Safe.num(p,0)+')">'+Safe.num(p,0)+'%</button>';
    }).join('') +
    '</div>' +
    '<div class="card-tint box-p3">' +
      '<div class="flex jb mb2">' +
        '<span class="tx-sm tx-m">Sell Price (sub-total)</span>' +
        '<span class="amt fw6 text-success" id="mo-sell-v">\u20b9'+fmtm(now.sell)+'</span>' +
      '</div>' +
      '<div class="flex jb mb2">' +
        '<span class="tx-sm tx-m">Gross Profit</span>' +
        '<span class="amt fw6 text-success" id="mo-profit">\u20b9'+fmtm(now.profit)+'</span>' +
      '</div>' +
      '<div class="flex jb mb2">' +
        '<span class="tx-sm tx-m">Net payable (charges, discount, GST)</span>' +
        '<span class="amt fw6" id="mo-net">\u20b9'+fmtm(now.payable)+'</span>' +
      '</div>' +
      '<div class="progress mt2"><div id="mo-bar" class="progress-bar" style="width:'+Safe.num(Math.min(start,100),0)+'%"></div></div>' +
    '</div>';

  openMo('Margin Optimizer', body, function() {
    var sl = document.getElementById('mo-slider');
    if (!sl) { closeMo(); return; }
    var nv = parseFloat(sl.value);
    /* Apply only changes something when the slider was moved to a different value; otherwise the markup stays exactly as it was */
    if (!_moTouched || !isFinite(nv) || nv === _moStart) { closeMo(); toast('Margin unchanged (' + _moStart + '%).', 2500, 'info'); return; }
    bldSnap('Set margin via optimizer');
    BLD.margin = nv;
    updSum();
    var rng = document.getElementById('mg-rng');
    if (rng) { rng.value = BLD.margin; var mgv = document.getElementById('mg-val'); if(mgv) mgv.textContent = BLD.margin+'%'; }
    closeMo();
    log('Margin set to ' + BLD.margin + '%');
    toast('Margin set to ' + BLD.margin + '% \u00b7 Save to keep');
  });
  setTimeout(function(){
    setMoSize('xs');var mf = document.getElementById('mo-f');
    if(mf) mf.innerHTML = '<button class="btn btn-secondary" onclick="closeMo()">Cancel</button><button class="btn btn-primary" onclick="moOk()">Apply Margin</button>';
  }, 30);
}

function updateMO(val) {
  val = parseFloat(val);
  if (!isFinite(val)) return;
  _moTouched = true;
  var r = moCalc(val);
  var pctEl  = document.getElementById('mo-pct');
  var sellEl = document.getElementById('mo-sell-v');
  var profEl = document.getElementById('mo-profit');
  var netEl  = document.getElementById('mo-net');
  var barEl  = document.getElementById('mo-bar');
  if (pctEl)  pctEl.textContent  = val + '%';
  if (sellEl) sellEl.textContent = '₹' + fmtm(r.sell);
  if (profEl) profEl.textContent = '₹' + fmtm(r.profit);
  if (netEl)  netEl.textContent  = '₹' + fmtm(r.payable);
  if (barEl)  barEl.style.width  = Math.min(val, 100) + '%';
  if (pctEl) {
    pctEl.className = 'amt badge ' + (val >= 30 ? 'badge-success' : val >= 20 ? 'badge-warning' : 'badge-danger');
  }
}

function cloneQuote(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  if (_serverMode()) { newQuote(false, function(){ SrvSales.openFresh(qid, function(fq){ _cloneInto(fq); }); }); return; }
  newQuote(false, function(){ _cloneInto(q); });     // fresh number, today's date, nothing carried over except the content
}
/* A-03: a New version is a clone that remembers the quote it revises; the two get their notes after the first save */
function newVersion(qid) {
  var q = _byId(DB.quotes, qid);
  if (!q) return;
  var rev = { id: q.id, qno: q.qno };
  var done = function (src) { _cloneInto(src); BLD._revOf = rev; };
  newQuote(false, function () { if (_serverMode()) SrvSales.openFresh(qid, done); else done(q); });
}
function _cloneInto(q) {
  _draftChecked = true;      // a Clone or Edit started the wizard: the old-draft question is not asked over it (it is asked on a plain start)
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
  if (typeof bomMarkSeen === 'function') BLD.boms.forEach(function (x) { bomMarkSeen(x); });
  BLD.activeBom  = 0;
  BLD.step       = (BLD.boms.length > 0) ? 2 : 1;
  if (_serverMode()) BLD.boms.forEach(function(b){ delete b.sid; (b.items||[]).forEach(function(i){ delete i.sid; delete i._o; }); });   // a clone is a NEW quote: no line of the old one is carried
  undoReset();
  go('build');
  log('Cloned '+q.qno+' → '+BLD.qno);
  toast('Cloned '+q.qno+' as '+(BLD.qno||'a new quote')+'. Not saved yet. Rates are copied: use Refresh prices for today\'s prices.', 5000);
}

/* ── DYNAMIC UI ENHANCER ─────────────────────────────────────── */
(function () {
  'use strict';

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

/* Deep-clone BLD into undo stack. Call it BEFORE you change BLD: the snapshot is what Ctrl+Z brings back. */
var _snapWindowOpen = false, _snapWindowLabel = '';
function bldSnap(label) {
  if (!BLD) return;
  _snapWindowOpen = false; clearTimeout(_snapDebounce);
  try {
    var snap = JSON.parse(JSON.stringify(BLD));
    _undoStack.push({ bld: snap, label: label || 'Edit' });
    if (_undoStack.length > 50) _undoStack.shift();
    _redoStack = [];                 // clear redo on new action
    _refreshUndoUI();
    if (typeof autoSaveSchedule === 'function') autoSaveSchedule();   // keep the autosaved draft current
  } catch(e) {}
}

/* Continuous inputs (typing a rate, qty, freight ...): ONE snapshot per burst of typing, taken at the first call of the burst,
   i.e. before the first change; the following changes within the delay belong to the same undo step. A different label starts a new step. */
function bldSnapDebounced(label, delayMs) {
  if (!_snapWindowOpen || _snapWindowLabel !== label) { bldSnap(label); _snapWindowOpen = true; _snapWindowLabel = label; }
  clearTimeout(_snapDebounce);
  _snapDebounce = setTimeout(function(){ _snapWindowOpen = false; }, delayMs || 600);
}

/* Undo — restore previous BLD state */
function bldUndo() {
  if (!_undoStack.length) { toast('Nothing to undo'); return; }
  _snapWindowOpen = false; clearTimeout(_snapDebounce);
  try {
    var cur  = JSON.parse(JSON.stringify(BLD));
    var prev = _undoStack.pop();
    _redoStack.push({ bld: cur, label: prev.label });
    BLD = prev.bld;
    go('build');
    toast('Undo: ' + prev.label, 1800);
    _refreshUndoUI();
  } catch(e) { toast('Could not undo. Check the BOM rows and correct them by hand.','warning'); }
}

/* Redo — reapply undone state */
function bldRedo() {
  if (!_redoStack.length) { toast('Nothing to redo'); return; }
  _snapWindowOpen = false; clearTimeout(_snapDebounce);
  try {
    var cur  = JSON.parse(JSON.stringify(BLD));
    var next = _redoStack.pop();
    _undoStack.push({ bld: cur, label: next.label });
    BLD = next.bld;
    go('build');
    toast('Redo: ' + next.label, 1800);
    _refreshUndoUI();
  } catch(e) { toast('Could not redo. Check the BOM rows and correct them by hand.','warning'); }
}


try{if(typeof _emsInit==='function')_emsInit();}catch(e){}




/* the variant list on a BOM or quote line was used. kind: 't' = BOM editor row index, 'b' = quote line id */
function variantPick(sel, kind, id){
  var own = sel.value === '__custom', box = sel.nextElementSibling;
  box.hidden = !own;
  variantSet(kind, id, own ? box.value : sel.value);
  if (own) box.focus();
}
function variantSet(kind, id, v){
  var it = kind === 't' ? _tmplItems[id] : ((activeBOM() || {}).items || []).find(function (i) { return i.id === id; });
  if (!it) return;
  it.variant = StoreUtils.cleanVariant(v);
  if (kind === 'b') autoSaveSchedule();
}
