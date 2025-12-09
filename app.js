    // Arabic display names map (built-in) with localStorage overrides
    const _builtinNames = {
        '2010.SR': 'سابك',
        '1120.SR': 'مصرف الراجحي',
        '7010.SR': 'الاتصالات السعودية',
        '1211.SR': 'معادن',
        '2020.SR': 'سابك للمغذيات الزراعية',
        '2222.SR': 'أرامكو السعودية',
        '4190.SR': 'جرير للتسويق',
        '4300.SR': 'دار الأركان'
    };
    function _getCustomNames(){
        try { return JSON.parse(localStorage.getItem('symbolNameMap')||'{}') || {}; } catch(_) { return {}; }
    }

    
    // Persist collapse state for API control section
    try {
        const updateCollapseIcon = (expanded) => {
            try{
                if (!apiCollapseToggleBtn) return;
                const i = apiCollapseToggleBtn.querySelector('i');
                if (!i) return;
                i.className = expanded ? 'bi bi-arrows-collapse' : 'bi bi-arrows-expand';
                apiCollapseToggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            }catch(_){ }
        };
        if (apiControlCollapse && window.bootstrap){
            const saved = localStorage.getItem('ui:apiCollapse') || 'show';
            const shouldShow = saved !== 'hide';
            // Apply initial state
            if (shouldShow) { apiControlCollapse.classList.add('show'); updateCollapseIcon(true); }
            else { apiControlCollapse.classList.remove('show'); updateCollapseIcon(false); }
            const c = bootstrap.Collapse.getOrCreateInstance(apiControlCollapse, { toggle: false });
            // Button click already handled by data-bs, just listen to events to persist
            apiControlCollapse.addEventListener('shown.bs.collapse', () => { localStorage.setItem('ui:apiCollapse','show'); updateCollapseIcon(true); });
            apiControlCollapse.addEventListener('hidden.bs.collapse', () => { localStorage.setItem('ui:apiCollapse','hide'); updateCollapseIcon(false); });
            _refreshAiSavedList();
        }
    } catch(_){ }

    function renderHistoryCharts(data){
        try{
            const priceCtx = document.getElementById('priceLineChart');
            const volCtx = document.getElementById('volumeBarChart');
            const sparkCtx = document.getElementById('miniSpark');
            if (!priceCtx || !volCtx) return;
            if (!Array.isArray(data) || !data.length) {
                if (priceLineChart){priceLineChart.destroy(); priceLineChart=null;}
                if (volumeBarChart){volumeBarChart.destroy(); volumeBarChart=null;}
                if (miniSparkChart){miniSparkChart.destroy(); miniSparkChart=null;}
                return;
            }
            const rowsAsc = [...data].sort((a,b)=> _parseLocalDate(a.date) - _parseLocalDate(b.date));
            const labels = rowsAsc.map(r=> _parseLocalDate(r.date).toLocaleDateString('ar-SA-u-ca-gregory',{month:'2-digit',day:'2-digit'}));
            const closes = rowsAsc.map(r=> Number(r.close));
            const vols = rowsAsc.map(r=> Number(r.volume||0));
            // price chart
            try { if (priceLineChart) { priceLineChart.destroy(); } } catch(_){ }
            const grad = priceCtx.getContext('2d').createLinearGradient(0,0,0,180);
            grad.addColorStop(0,'rgba(34,197,94,0.35)');
            grad.addColorStop(1,'rgba(34,197,94,0.03)');
            priceLineChart = new Chart(priceCtx, {
                type:'line',
                data:{ labels, datasets:[{ label:'الإغلاق', data: closes, borderColor:'#22c55e', backgroundColor:grad, fill:true, tension:0.3, pointRadius:0 }] },
                options:{ responsive:true, maintainAspectRatio:false, scales:{ x:{ ticks:{ color:'#adb5bd' }, grid:{ color:'rgba(255,255,255,0.05)'} }, y:{ ticks:{ color:'#adb5bd' }, grid:{ color:'rgba(255,255,255,0.06)'} } }, plugins:{ legend:{ display:false }, tooltip:{ rtl:true, callbacks:{ label:(ctx)=> `الإغلاق: ${ctx.parsed.y.toFixed(2)}` } } } }
            });
            // volume chart with color per day up/down
            const colors = rowsAsc.map((r,i)=>{
                const prev = i>0 ? Number(rowsAsc[i-1].close) : Number(r.open);
                return (Number(r.close)>=prev) ? 'rgba(34,197,94,0.85)' : 'rgba(239,68,68,0.85)';
            });
            try { if (volumeBarChart) { volumeBarChart.destroy(); } } catch(_){ }
            volumeBarChart = new Chart(volCtx, {
                type:'bar',
                data:{ labels, datasets:[{ label:'الحجم', data: vols, backgroundColor: colors, borderWidth:0 }] },
                options:{ responsive:true, maintainAspectRatio:false, scales:{ x:{ ticks:{ color:'#adb5bd' }, grid:{ display:false } }, y:{ ticks:{ color:'#adb5bd' }, grid:{ color:'rgba(255,255,255,0.06)' } } }, plugins:{ legend:{ display:false }, tooltip:{ rtl:true, callbacks:{ label:(ctx)=> `الحجم: ${Number(ctx.parsed.y).toLocaleString('ar-SA')}` } } } }
            });
            // mini sparkline
            if (sparkCtx){
                try { if (miniSparkChart) miniSparkChart.destroy(); } catch(_){ }
                const up = closes[closes.length-1] >= closes[Math.max(0, closes.length-2)] ? '#22c55e' : '#ef4444';
                const g2 = sparkCtx.getContext('2d').createLinearGradient(0,0,0,60);
                g2.addColorStop(0, up==='#22c55e'?'rgba(34,197,94,0.35)':'rgba(239,68,68,0.35)');
                g2.addColorStop(1, 'rgba(0,0,0,0)');
                miniSparkChart = new Chart(sparkCtx, {
                    type:'line',
                    data:{ labels, datasets:[{ data: closes, borderColor: up, backgroundColor:g2, fill:true, tension:0.3, pointRadius:0 }] },
                    options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false }, tooltip:{ enabled:false } }, scales:{ x:{ display:false }, y:{ display:false } } }
                });
            }
        }catch(_){ }
    }
    // Heuristic Arabicization for English market names
    function _arabizeName(name, symbol){
        try{
            let s = String(name||'').trim();
            if (!s) return symbol || '';
            const rep = [
                [/\bSAUDI\b/gi,'السعودية'],[/\bARABIAN\b/gi,'العربية'],[/\bARABIA\b/gi,'العربية'],[/\bNATIONAL\b/gi,'الوطنية'],
                [/\bCOMPANY\b|\bCO\.?\b/gi,'شركة'],[/\bGROUP\b/gi,'مجموعة'],[/\bHOLDING\b/gi,'القابضة'],[/\bINDUSTRIAL\b/gi,'الصناعية'],
                [/\bINVESTMENT\b/gi,'الاستثمار'],[/\bDEVELOPMENT\b/gi,'التطوير'],[/\bBANK\b/gi,'بنك'],[/\bFINANCIAL\b/gi,'المالية'],
                [/\bTELECOM(MUNICATIONS)?\b/gi,'الاتصالات'],[/\bMOBILE\b/gi,'الموبايل'],[/\bINSURANCE\b/gi,'التأمين'],[/\bCOOPERATIVE\b/gi,'التعاونية'],
                [/\bCEMENT\b/gi,'أسمنت'],[/\bPAPER\b/gi,'الورق'],[/\bFOOD(S)?\b/gi,'الأغذية'],[/\bDAIRY\b/gi,'الألبان'],[/\bMARKETS?\b/gi,'الأسواق'],
                [/\bCHEMICALS?\b/gi,'الكيماويات'],[/\bPETROCHEMICALS?\b/gi,'البتروكيماويات'],[/\bFERTILIZER(S)?\b/gi,'الأسمدة'],
                [/\bMINING\b/gi,'التعدين'],[/\bSTEEL\b/gi,'الصلب'],[/\bPIPES?\b/gi,'الأنابيب'],[/\bGLASS\b/gi,'الزجاج'],
                [/\bHEALTH(CARE)?\b/gi,'الرعاية الصحية'],[/\bMEDICAL\b/gi,'الطبية'],[/\bPHARMACEUTICAL(S)?\b/gi,'الأدوية'],
                [/\bREAL ESTATE\b/gi,'العقارية'],[/\bREIT\b/gi,'ريت'],[/\bTRANSPORT(ATION)?\b/gi,'النقل'],[/\bSERVICES?\b/gi,'الخدمات'],
                [/\bPOWER\b/gi,'الطاقة'],[/\bELECTRICITY\b/gi,'الكهرباء'],[/\bCATERING\b/gi,'التموين'],[/\bMARKETING\b/gi,'التسويق'],
                [/\bWATER\b/gi,'المياه'],[/\bTECH(NOLOGY)?\b/gi,'التقنية'],[/\bSOLUTIONS?\b/gi,'الحلول'],[/\bINFORMATION\b/gi,'المعلومات'],
                [/\bSYSTEM(S)?\b/gi,'الأنظمة'],[/\bFACTORY\b/gi,'مصنع'],[/\bMETAL\b/gi,'المعادن'],[/\bINDUSTRIES\b/gi,'للصناعات'],
                [/\bADVANCED?\b/gi,'المتقدمة'],[/\bSUPPLIES\b/gi,'المستلزمات'],[/\bDISTRIBUTION\b/gi,'التوزيع'],
                [/\bCENTER(S)?\b|\bCENTRE(S)?\b/gi,'المركز'],[/\bNETWORKERS\b/gi,'للشبكات'],
                [/\bEQUITY\b/gi,'الأسهم'],[/\bETF\b/gi,'صندوق متداول'],[/\bGOLD\b/gi,'الذهب'],[/\bSOVEREIGN\b/gi,'السيادية'],[/\bSUKUK\b/gi,'صكوك'],[/\bGOVERNMENT\b/gi,'الحكومية'],
                [/\bHOSPITALITY\b/gi,'للضيافة'],[/\bTOKIO\b/gi,'توكيو'],[/\bMARINE\b/gi,'مارين'],[/\bTAKAFUL\b/gi,'تكافل'],[/\bSOLIDARITY\b/gi,'سوليدرتي'],
                [/\bARAB\b/gi,'العربية'],[/\bSEA\b/gi,'البحر'],
                [/\bINTERNATIONAL\b/gi,'الدولية'],[/\bUNITED\b/gi,'المتحدة'],[/\bEAST(ERN)?\b/gi,'الشرقية'],[/\bWEST(ERN)?\b/gi,'الغربية'],
                [/\bSOUTH(ERN)?\b/gi,'الجنوبية'],[/\bNORTH(ERN)?\b/gi,'الشمالية'],[/\bCITY\b/gi,'المدينة'],[/\bKINGDOM\b/gi,'المملكة']
            ];
            for (const [re, ar] of rep){ s = s.replace(re, ar); }
            // Replace connectors & leftovers
            s = s.replace(/\s*&\s*/g,' و ')
                 .replace(/\bAND\b/gi,'و')
                 .replace(/\bLLC\b|\bSJSC\b|\bSCJSC\b|\bLTD\b/gi,'')
                 .replace(/\s{2,}/g,' ')
                 .replace(/\s*\.+\s*/g,' ')
                 .trim();
            return s || (symbol||'');
        }catch(_){ return symbol || ''; }
    }

    function _aiKey(sym, sDate, eDate){
        return `ai:${sym}|${sDate}|${eDate}`;
    }
    function _saveAIAnalysis(sym, sDate, eDate, provider, text, reco){
        try{ const obj = { t: Date.now(), provider: provider||'', text: String(text||''), reco: reco||null }; localStorage.setItem(_aiKey(sym, sDate, eDate), JSON.stringify(obj)); }catch(_){ }
    }
    function _loadAIAnalysis(sym, sDate, eDate){
        try{ const obj = JSON.parse(localStorage.getItem(_aiKey(sym, sDate, eDate))||'null'); if (obj && obj.text){ return obj; } }catch(_){ }
        return null;
    }

    function _renderAIReco(reco){
        try{
            if (!reco){
                if (aiRecoTrendIcon){ aiRecoTrendIcon.className = 'bi bi-dash-circle text-muted fs-5'; }
                if (aiRecoTrendText){ aiRecoTrendText.className='fw-semibold text-muted'; aiRecoTrendText.textContent='لا توصية'; }
                if (aiRecoInvestText){ aiRecoInvestText.className='text-info'; aiRecoInvestText.textContent='—'; }
                if (aiRecoOutlookText){ aiRecoOutlookText.className='text-secondary'; aiRecoOutlookText.textContent='—'; }
                return;
            }
            const trend = reco.trend||'neutral';
            if (trend==='up'){
                if (aiRecoTrendIcon) aiRecoTrendIcon.className='bi bi-arrow-up-circle-fill text-success fs-5';
                if (aiRecoTrendText){ aiRecoTrendText.className='fw-semibold text-success'; aiRecoTrendText.textContent='صاعد'; }
            } else if (trend==='down'){
                if (aiRecoTrendIcon) aiRecoTrendIcon.className='bi bi-arrow-down-circle-fill text-danger fs-5';
                if (aiRecoTrendText){ aiRecoTrendText.className='fw-semibold text-danger'; aiRecoTrendText.textContent='هابط'; }
            } else {
                if (aiRecoTrendIcon) aiRecoTrendIcon.className='bi bi-dash-circle text-muted fs-5';
                if (aiRecoTrendText){ aiRecoTrendText.className='fw-semibold text-muted'; aiRecoTrendText.textContent='محايد'; }
            }
            if (aiRecoInvestText){ aiRecoInvestText.className = reco.investClass || 'text-info'; aiRecoInvestText.textContent = reco.invest || '—'; }
            if (aiRecoOutlookText){ aiRecoOutlookText.className = reco.outlookClass || 'text-secondary'; aiRecoOutlookText.textContent = reco.outlook || '—'; }
        }catch(_){ }
    }

    function _deriveAIRecoFromText(text, hints){
        try{
            const t = String(text||'').toLowerCase();
            const ar = (s)=> t.includes(s);
            let trend = 'neutral';
            if (ar('صاعد') || ar('ارتفاع') || ar('bullish')) trend='up';
            if (ar('هابط') || ar('انخفاض') || ar('bearish')) trend='down';
            if (ar('محايد')) trend='neutral';
            let invest = '';
            let investClass = 'text-info';
            if (ar('الاستثمار') || ar('يصلح للاستثمار') || ar('احتفاظ') || ar('الاحتفاظ') || ar('الاحتفاظ به')){ invest='مناسب للاستثمار/الاحتفاظ'; investClass='text-success'; }
            if (ar('غير مناسب') || ar('لا يصلح') || ar('تجنب')){ invest='غير مناسب حاليًا'; investClass='text-danger'; }
            let outlook = '';
            let outlookClass = 'text-secondary';
            if (ar('إيجابي') || ar('متفائل') || ar('تحسن')){ outlook='نظرة مستقبلية إيجابية'; outlookClass='text-success'; }
            else if (ar('سلبي') || ar('متراجع') || ar('تدهور')){ outlook='نظرة مستقبلية سلبية'; outlookClass='text-danger'; }
            else if (ar('محايد')){ outlook='نظرة مستقبلية محايدة'; outlookClass='text-muted'; }
            // Fallback heuristics if empty
            if (!invest && hints){
                if (hints.trend==='up') { invest='يميل للاستثمار/الاحتفاظ'; investClass='text-success'; }
                else if (hints.trend==='down') { invest='غير مناسب حاليًا'; investClass='text-danger'; }
            }
            if (!outlook && hints){
                outlook = hints.outlook || (hints.trend==='up' ? 'نظرة مستقبلية إيجابية' : (hints.trend==='down' ? 'نظرة مستقبلية سلبية' : 'نظرة مستقبلية محايدة'));
                outlookClass = hints.trend==='up' ? 'text-success' : hints.trend==='down' ? 'text-danger' : 'text-muted';
            }
            return { trend, invest, outlook, investClass, outlookClass };
        }catch(_){ return null; }
    }

    function _deriveHeuristicReco(){
        try{
            const ma50v = parseFloat(ma50El?.textContent||'');
            const ma200v = parseFloat(ma200El?.textContent||'');
            const rsiv = parseFloat(rsiEl?.textContent||'');
            let trend='neutral';
            if (!isNaN(ma50v) && !isNaN(ma200v)){
                trend = ma50v>ma200v ? 'up' : 'down';
            }
            if (!isNaN(rsiv)){
                if (rsiv>70) trend = 'down';
                else if (rsiv<30) trend = 'up';
            }
            const outlook = trend==='up' ? 'نظرة مستقبلية إيجابية' : trend==='down' ? 'نظرة مستقبلية سلبية' : 'نظرة مستقبلية محايدة';
            const invest = trend==='up' ? 'يميل للاستثمار/الاحتفاظ' : trend==='down' ? 'غير مناسب حاليًا' : '—';
            const investClass = trend==='down' ? 'text-danger' : trend==='up' ? 'text-success' : 'text-info';
            const outlookClass = trend==='down' ? 'text-danger' : trend==='up' ? 'text-success' : 'text-muted';
            return { trend, invest, outlook, investClass, outlookClass };
        }catch(_){ return null; }
    }

    function _setDataStatus(el, isReal){
        try {
            if (!el) return;
            if (isReal === undefined || isReal === null) { el.innerHTML = ''; return; }
            const color = isReal ? 'text-success' : 'text-warning';
            const title = isReal ? 'بيانات حقيقية من API' : 'بيانات وهمية/تجريبية';
            el.innerHTML = `<i class="bi bi-circle-fill ${color}" title="${title}"></i>`;
        } catch(_){}
    }
    // Parse 'YYYY-MM-DD' as a local date (avoid UTC shift) for historical rows
    function _parseLocalDate(s){
        try{
            if (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)){
                const [y,m,d] = s.split('-').map(Number);
                return new Date(y, m-1, d);
            }
            return new Date(s);
        }catch(_){ return new Date(s); }
    }
    // Riyadh time helpers
    function _nowInRiyadh(){ try { return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Riyadh' })); } catch(_){ return new Date(); } }
    function _riyadhTodayStr(){ try { const n=_nowInRiyadh(); const y=n.getFullYear(); const m=String(n.getMonth()+1).padStart(2,'0'); const d=String(n.getDate()).padStart(2,'0'); return `${y}-${m}-${d}`; } catch(_){ return new Date().toISOString().slice(0,10); } }
    function _isRiyadhMarketClosedNow(){
        try{
            const n=_nowInRiyadh();
            const dow=n.getDay(); // 0=Sun, 4=Thu
            if (dow===5 || dow===6) return true; // Fri/Sat closed
            const h=n.getHours();
            const min=n.getMinutes();
            // Trading session ~ 10:00 to 15:00 Asia/Riyadh
            const afterClose = (h>15) || (h===15 && min>=0);
            const beforeOpen = (h<10);
            // Consider closed outside trading hours
            return afterClose || beforeOpen;
        }catch(_){ return false; }
    }
    function resolveDisplayName(symbol, fallback){
        const s = String(symbol||'').toUpperCase();
        const custom = _getCustomNames();
        const direct = custom[s] || _builtinNames[s];
        if (direct) return direct;
        // Fallback: Arabicize English names if provided, else use symbol
        const base = fallback && typeof fallback === 'string' ? fallback : '';
        let ar = _arabizeName(base, s);
        try { ar = String(ar||'').replace(/\s{2,}/g,' ').trim(); } catch(_){ }
        // If too generic after arabization, try to keep a brand token from the base
        const tooGeneric = !ar || /^\s*$/.test(ar) || /^(مجموعة|شركة|القابضة|الصناعية|الأسهم|ريت|بنك|الخدمات|العقارية)$/u.test(ar);
        if (tooGeneric && base){
            const tokens = String(base).toUpperCase().split(/[^A-Z0-9]+/).filter(t => t && !/(GROUP|COMPANY|CO|HOLDING|INDUSTRIES|INDUSTRY|LIMITED|LTD|PLC|LLC|BANK|ETF|FUND)/.test(t));
            let brand = tokens.sort((a,b)=> b.length - a.length)[0] || '';
            const translit = { 'SAVOLA':'صافولا' };
            const arBrand = translit[brand] || brand;
            if (/مجموعة/.test(ar)) return (`${ar} ${arBrand}`).trim();
            if (/شركة/.test(ar)) return (`${ar} ${arBrand}`).trim();
            return (arBrand ? `${ar || ''} ${arBrand}`.trim() : (ar || s));
        }
        return ar || s;
    }

    // Build reverse index from Arabic name -> symbols
    function _buildNameIndex(){
        const idx = new Map();
        const push = (name, sym) => {
            if (!name || !sym) return;
            const key = String(name).trim().toLowerCase();
            if (!key) return;
            if (!idx.has(key)) idx.set(key, new Set());
            idx.get(key).add(String(sym).toUpperCase());
        };
        // from builtin map
        Object.entries(_builtinNames).forEach(([sym, name]) => push(name, sym));
        // from custom overrides
        try { const custom = _getCustomNames(); Object.entries(custom).forEach(([sym,name]) => push(name, sym)); } catch(_){ }
        // from watchlist
        try { (JSON.parse(localStorage.getItem('watchlist')||'[]')||[]).forEach(s => push(s.name||'', s.symbol)); } catch(_){ }
        // from cached market list (XSAU)
        try {
            const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
            const list = cached && Array.isArray(cached.d) ? cached.d : [];
            list.forEach(it => push(it.name||'', _normalizeSaudiSymbol(it.symbol)));
        } catch(_){ }
        // common mock entries
        const mock = [
            { symbol: '1211.SR', name: 'شركة التصنيع الوطنية' },
            { symbol: '2010.SR', name: 'سابك' },
            { symbol: '4200.SR', name: 'الدوائية' },
            { symbol: '7010.SR', name: 'الاتصالات السعودية' },
            { symbol: '1120.SR', name: 'الراجحي' }
        ];
        mock.forEach(s => push(s.name, s.symbol));
        return idx;
    }
document.addEventListener('DOMContentLoaded', function() {
    // Initialize variables
    let watchlist = JSON.parse(localStorage.getItem('watchlist')) || [];
    // Backward-compat single key (used if per-provider keys not set)
    let apiKey = localStorage.getItem('apiKey') || 'demo';
    // Provider selection and separate keys
    let providerPref = localStorage.getItem('providerPref') || 'auto';
    let aiProviderPref = localStorage.getItem('aiProviderPref') || 'none';
    let apiKeyFinnhubLS = localStorage.getItem('apiKey_finnhub') || '';
    let apiKeyMarketstackLS = localStorage.getItem('apiKey_marketstack') || '';
    let apiKeyOpenAILS = localStorage.getItem('apiKey_openai') || '';
    let apiKeyDeepSeekLS = localStorage.getItem('apiKey_deepseek') || '';
    let apiKeyGeminiLS = localStorage.getItem('apiKey_gemini') || '';
    let currentStock = null;
    let technicalChart = null;
    let priceLineChart = null;
    let volumeBarChart = null;
    let miniSparkChart = null;
    const _inFlight = new Map();
    const _lastTick = new Map();
    const _quoteCache = new Map();
    const _searchCache = new Map();
    const _histCache = new Map();
    const _resolvedMsVariant = new Map(); // symbol -> variant used successfully
    const _quotaBackoff = new Map(); // provider -> until timestamp
    function _now(){ return Date.now(); }
    function _cacheGet(map, key, ttl){ const v = map.get(key); if (!v) return null; if (_now() - v.t > ttl) { map.delete(key); return null; } return v.d; }
    function _cacheSet(map, key, data){ map.set(key, { d: data, t: _now() }); }
    function _dedup(key, fn){ if (_inFlight.has(key)) return _inFlight.get(key); const p = (async()=>{ try{ return await fn(); } finally { _inFlight.delete(key); } })(); _inFlight.set(key, p); return p; }
    async function _throttledFetch(url, opts, bucket, minMs){ const k = bucket || 'default'; const min = Math.max(0, minMs||1200); const last = _lastTick.get(k)||0; const wait = last + min - _now(); if (wait>0) await new Promise(r=>setTimeout(r, wait)); const res = await fetch(url, opts||{}); _lastTick.set(k, _now()); return res; }
    function _quotaOk(provider){ const until = _quotaBackoff.get(provider)||0; return _now() > until; }
    function _tripQuota(provider){ _quotaBackoff.set(provider, _now() + 10*60*1000); }
    
    // DOM Elements
    const apiKeyInput = document.getElementById('apiKey');
    const apiToggle = document.getElementById('apiToggle');
    const saveApiKeyBtn = document.getElementById('saveApiKey');
    const apiKeyContainer = document.getElementById('apiKeyContainer');
    const providerSelect = document.getElementById('providerSelect');
    const apiKeyFinnhubInput = document.getElementById('apiKeyFinnhub');
    const apiKeyMarketstackInput = document.getElementById('apiKeyMarketstack');
    const saveApiKeyFinnhubBtn = document.getElementById('saveApiKeyFinnhub');
    const saveApiKeyMarketstackBtn = document.getElementById('saveApiKeyMarketstack');
    const aiProviderSelect = document.getElementById('aiProviderSelect');
    const addProviderName = document.getElementById('addProviderName');
    const addProviderBtn = document.getElementById('addProviderBtn');
    const removeProviderBtn = document.getElementById('removeProviderBtn');
    const addAIProviderName = document.getElementById('addAIProviderName');
    const addAIProviderBtn = document.getElementById('addAIProviderBtn');
    const removeAIProviderBtn = document.getElementById('removeAIProviderBtn');
    const customProviderKeyGroup = document.getElementById('customProviderKeyGroup');
    const customProviderLabel = document.getElementById('customProviderLabel');
    const customProviderKey = document.getElementById('customProviderKey');
    const saveCustomProviderKeyBtn = document.getElementById('saveCustomProviderKey');
    const customAIKeyGroup = document.getElementById('customAIKeyGroup');
    const customAIProviderLabel = document.getElementById('customAIProviderLabel');
    const customAIProviderKey = document.getElementById('customAIProviderKey');
    const saveCustomAIProviderKeyBtn = document.getElementById('saveCustomAIProviderKey');
    const apiKeyOpenAIInput = document.getElementById('apiKeyOpenAI');
    const apiKeyDeepSeekInput = document.getElementById('apiKeyDeepSeek');
    const apiKeyGeminiInput = document.getElementById('apiKeyGemini');
    const saveApiKeyOpenAIBtn = document.getElementById('saveApiKeyOpenAI');
    const saveApiKeyDeepSeekBtn = document.getElementById('saveApiKeyDeepSeek');
    const saveApiKeyGeminiBtn = document.getElementById('saveApiKeyGemini');
    const stockSearch = document.getElementById('stockSearch');
    const searchBtn = document.getElementById('searchBtn');
    const searchResults = document.getElementById('searchResults');
    const watchlistContainer = document.getElementById('watchlist');
    const watchlistCount = document.getElementById('watchlistCount');
    const currentStockName = document.getElementById('currentStockName');
    const technicalStockName = document.getElementById('technicalStockName');
    const financialStockName = document.getElementById('financialStockName');
    const historyStockName = document.getElementById('historyStockName');
    const loadHistoryBtn = document.getElementById('loadHistory');
    const refreshBtn = document.getElementById('refreshBtn');
    const autoRefreshToggle = document.getElementById('autoRefreshToggle'); // legacy (may be null)
    const autoRefreshSelect = document.getElementById('autoRefreshSelect');
    const autoRefreshStatus = document.getElementById('autoRefreshStatus');
    
    // Price elements
    const currentPriceEl = document.getElementById('currentPrice');
    const changeEl = document.getElementById('change');
    const changePercentEl = document.getElementById('changePercent');
    const highPriceEl = document.getElementById('highPrice');
    const lowPriceEl = document.getElementById('lowPrice');
    const volumeEl = document.getElementById('volume');
    
    // Technical analysis elements
    const ma50El = document.getElementById('ma50');
    const ma200El = document.getElementById('ma200');
    const rsiEl = document.getElementById('rsi');
    const adxEl = document.getElementById('adx');
    const technicalDateInfo = document.getElementById('technicalDateInfo');
    
    // Financial analysis elements
    const epsEl = document.getElementById('eps');
    const bookValueEl = document.getElementById('bookValue');
    const peEl = document.getElementById('pe');
    const roeEl = document.getElementById('roe');
    const netIncomeEl = document.getElementById('netIncome');
    const totalAssetsEl = document.getElementById('totalAssets');
    
    // History elements
    const historyTableBody = document.getElementById('historyTableBody');
    const startDateInput = document.getElementById('startDate');
    const endDateInput = document.getElementById('endDate');
    const saveAllHistoryBtn = document.getElementById('saveAllHistory');
    const computeTechnicalsBtn = document.getElementById('computeTechnicalsBtn');
    const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn');
    const aiAnalysisOutput = document.getElementById('aiAnalysisOutput');
    const aiRecoTrendIcon = document.getElementById('aiRecoTrendIcon');
    const aiRecoTrendText = document.getElementById('aiRecoTrendText');
    const aiRecoInvestText = document.getElementById('aiRecoInvestText');
    const aiRecoOutlookText = document.getElementById('aiRecoOutlookText');
    const technicalTabBtn = document.getElementById('technical-tab');
    const pricesDataStatus = document.getElementById('pricesDataStatus');
    const technicalDataStatus = document.getElementById('technicalDataStatus');
    const financialDataStatus = document.getElementById('financialDataStatus');
    const historyDataStatus = document.getElementById('historyDataStatus');
    // AI saved analysis UI
    const aiSavedList = document.getElementById('aiSavedList');
    const aiViewSavedBtn = document.getElementById('aiViewSavedBtn');
    const aiDeleteSavedBtn = document.getElementById('aiDeleteSavedBtn');
    const aiSavedModalEl = document.getElementById('aiSavedModal');
    const aiSavedContentEl = document.getElementById('aiSavedContent');
    const aiSavedMetaEl = document.getElementById('aiSavedMeta');
    // Market tab elements
    const fetchMarketXsauBtn = document.getElementById('fetchMarketXsau');
    const saveMarketXsauBtn = document.getElementById('saveMarketXsau');
    const marketStatusEl = document.getElementById('marketStatus');
    const marketListEl = document.getElementById('marketList');
    // All-stocks tab elements
    const allStocksTabBtn = document.getElementById('allstocks-tab');
    const allStocksSearch = document.getElementById('allStocksSearch');
    const allStocksClearSearch = document.getElementById('allStocksClearSearch');
    const allStocksRefreshBtn = document.getElementById('allStocksRefreshBtn');
    const allStocksRefreshSelectedBtn = document.getElementById('allStocksRefreshSelectedBtn');
    const allStocksAutoRefreshSelect = document.getElementById('allStocksAutoRefreshSelect');
    const allStocksAutoRefreshStatus = document.getElementById('allStocksAutoRefreshStatus');
    const allStocksSelectAll = document.getElementById('allStocksSelectAll');
    const allStocksTbody = document.getElementById('allStocksTbody');
    const allStocksCount = document.getElementById('allStocksCount');
    const allStocksStatusHeader = document.getElementById('allStocksStatusHeader');
    const allStocksAccumHeader = document.getElementById('allStocksAccumHeader');
    const marketSearchInput = document.getElementById('marketSearch');
    const marketTabBtn = document.getElementById('market-tab');
    const batchRefreshWatchlistBtn = document.getElementById('batchRefreshWatchlist');
    const apiControlCollapse = document.getElementById('apiControlCollapse');
    const apiCollapseToggleBtn = document.getElementById('apiCollapseToggleBtn');
    // Delete confirm modal elements
    const deleteConfirmModalEl = document.getElementById('deleteConfirmModal');
    const deleteConfirmNameEl = document.getElementById('deleteConfirmName');
    const deleteConfirmSymbolEl = document.getElementById('deleteConfirmSymbol');
    const deleteConfirmBtn = document.getElementById('deleteConfirmBtn');
    let _pendingDeleteSymbol = '';
    
    // Set default date range (last 30 days)
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 1);
    
    startDateInput.valueAsDate = startDate;
    endDateInput.valueAsDate = endDate;
    
    // Initialize API key state
    if (providerSelect) providerSelect.value = providerPref;
    apiKeyInput && (apiKeyInput.value = apiKey);
    if (apiKeyFinnhubInput) apiKeyFinnhubInput.value = apiKeyFinnhubLS;
    if (apiKeyMarketstackInput) apiKeyMarketstackInput.value = apiKeyMarketstackLS;
    if (aiProviderSelect) aiProviderSelect.value = aiProviderPref;
    if (apiKeyOpenAIInput) apiKeyOpenAIInput.value = apiKeyOpenAILS;
    if (apiKeyDeepSeekInput) apiKeyDeepSeekInput.value = apiKeyDeepSeekLS;
    if (apiKeyGeminiInput) apiKeyGeminiInput.value = apiKeyGeminiLS;
    if (apiKeyInput) {
        apiKeyInput.disabled = false;
        apiKeyInput.readOnly = false;
    }
    if (saveApiKeyBtn) {
        saveApiKeyBtn.disabled = false;
        saveApiKeyBtn.style.display = 'inline-block';
    }
    if (apiKeyContainer && apiToggle) apiKeyContainer.style.display = apiToggle.checked ? 'block' : 'none';
    // Initialize custom provider/AI UI visibility
    try { _updateCustomProviderUI(); } catch(_){ }
    try { _updateCustomAIUI(); } catch(_){ }
    // One-time migration: normalize cached market list to .SR and Arabic names
    try {
        const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
        const list = cached && Array.isArray(cached.d) ? cached.d : null;
        if (list && list.length) {
            const seen = new Set();
            const migrated = [];
            for (const it of list){
                const sym = _normalizeSaudiSymbol(it.symbol || '');
                if (!sym || seen.has(sym)) continue;
                seen.add(sym);
                const arName = resolveDisplayName(sym, it.name || sym);
                migrated.push({ symbol: sym, name: arName });
            }
            localStorage.setItem('market:xsau:list', JSON.stringify({ d: migrated, t: Date.now() }));
        }
    } catch(_){ }
    
    // Load custom providers into selects
    try {
        function _loadCustomProviders(){
            try{
                const dataProv = JSON.parse(localStorage.getItem('custom:providers')||'[]')||[];
                const aiProv = JSON.parse(localStorage.getItem('custom:aiProviders')||'[]')||[];
                if (providerSelect && Array.isArray(dataProv)){
                    const existing = new Set(Array.from(providerSelect.options).map(o=>o.value));
                    dataProv.forEach(name=>{ const v=String(name||'').trim(); if (v && !existing.has(v)){ const opt=document.createElement('option'); opt.value=v; opt.textContent=v; providerSelect.appendChild(opt); existing.add(v);} });
                }
                if (aiProviderSelect && Array.isArray(aiProv)){
                    const existing = new Set(Array.from(aiProviderSelect.options).map(o=>o.value));
                    aiProv.forEach(name=>{ const v=String(name||'').trim(); if (v && !existing.has(v)){ const opt=document.createElement('option'); opt.value=v; opt.textContent=v; aiProviderSelect.appendChild(opt); existing.add(v);} });
                }
            }catch(_){ }
        }
        _loadCustomProviders();
    } catch(_){ }

    // Custom provider UI helpers
    function _isBuiltinProvider(v){ return v==='auto' || v==='finnhub' || v==='marketstack'; }
    function _isBuiltinAI(v){ return v==='none' || v==='openai' || v==='deepseek' || v==='gemini'; }
    function _customProvKeyName(name){ return `apiKey_custom_provider_${name}`; }
    function _customAIKeyName(name){ return `apiKey_custom_ai_${name}`; }
    function _updateCustomProviderUI(){
        try{
            const val = String(providerSelect?.value||'').trim();
            const isCustom = val && !_isBuiltinProvider(val);
            if (customProviderKeyGroup) customProviderKeyGroup.style.display = isCustom ? 'block' : 'none';
            if (isCustom && customProviderLabel) customProviderLabel.textContent = val;
            if (isCustom && customProviderKey){ try{ customProviderKey.value = localStorage.getItem(_customProvKeyName(val))||''; }catch(_){ customProviderKey.value=''; }
            }
        }catch(_){ }
    }
    function _updateCustomAIUI(){
        try{
            const val = String(aiProviderSelect?.value||'').trim();
            const isCustom = val && !_isBuiltinAI(val);
            if (customAIKeyGroup) customAIKeyGroup.style.display = isCustom ? 'block' : 'none';
            if (isCustom && customAIProviderLabel) customAIProviderLabel.textContent = val;
            if (isCustom && customAIProviderKey){ try{ customAIProviderKey.value = localStorage.getItem(_customAIKeyName(val))||''; }catch(_){ customAIProviderKey.value=''; }
            }
        }catch(_){ }
    }

    // AI saved analysis actions (in-scope to ensure elements exist)
    if (aiViewSavedBtn){
        aiViewSavedBtn.addEventListener('click', () => {
            try{
                if (!aiSavedList || !aiSavedList.value){ showAlert('اختر تحليلًا محفوظًا من القائمة', 'info'); return; }
                const key = aiSavedList.value;
                const obj = JSON.parse(localStorage.getItem(key)||'null');
                if (!obj){ showAlert('لا يوجد محتوى محفوظ لهذا الاختيار', 'warning'); return; }
                const parts = key.split(':')[1].split('|');
                const sym = parts[0]; const sDate=parts[1]; const eDate=parts[2];
                if (aiSavedMetaEl) aiSavedMetaEl.textContent = `${sym} — ${sDate} → ${eDate} • ${new Date(obj.t).toLocaleString('ar-SA-u-ca-gregory')} • ${obj.provider||'محلي'}`;
                if (aiSavedContentEl) aiSavedContentEl.textContent = obj.text||'';
                if (aiSavedModalEl && window.bootstrap){ bootstrap.Modal.getOrCreateInstance(aiSavedModalEl).show(); }
            }catch(e){ console.error(e); }
        });
    }
    if (aiDeleteSavedBtn){
        aiDeleteSavedBtn.addEventListener('click', () => {
            try{
                if (!aiSavedList || !aiSavedList.value){ showAlert('اختر تحليلًا محفوظًا من القائمة', 'info'); return; }
                const key = aiSavedList.value;
                const ok = confirm('هل تريد حذف هذا التحليل المحفوظ؟');
                if (!ok) return;
                localStorage.removeItem(key);
                _refreshAiSavedList();
                showAlert('تم حذف التحليل المحفوظ', 'success');
            }catch(e){ console.error(e); showAlert('تعذر حذف التحليل', 'danger'); }
        });
    }

    // Event Listeners
    apiToggle && apiToggle.addEventListener('change', toggleApiKeyInput);
    saveApiKeyBtn && saveApiKeyBtn.addEventListener('click', saveApiKey);
    saveApiKeyFinnhubBtn && saveApiKeyFinnhubBtn.addEventListener('click', saveApiKeyFinnhub);
    saveApiKeyMarketstackBtn && saveApiKeyMarketstackBtn.addEventListener('click', saveApiKeyMarketstack);
    saveApiKeyOpenAIBtn && saveApiKeyOpenAIBtn.addEventListener('click', saveApiKeyOpenAI);
    saveApiKeyDeepSeekBtn && saveApiKeyDeepSeekBtn.addEventListener('click', saveApiKeyDeepSeek);
    saveApiKeyGeminiBtn && saveApiKeyGeminiBtn.addEventListener('click', saveApiKeyGemini);
    providerSelect && providerSelect.addEventListener('change', function(){
        providerPref = this.value || 'auto';
        localStorage.setItem('providerPref', providerPref);
        showAlert('تم حفظ المزوّد المختار', 'info');
        try { _updateCustomProviderUI(); } catch(_){ }
        // If custom provider selected and no key saved, prompt once for convenience
        try{
            const val = String(providerSelect?.value||'').trim();
            const isCustom = val && !_isBuiltinProvider(val);
            if (isCustom){
                const existing = localStorage.getItem(_customProvKeyName(val)) || '';
                if (!existing){
                    const key = prompt(`أدخل API Key للمزوّد: ${val}`) || '';
                    if (key.trim()){
                        localStorage.setItem(_customProvKeyName(val), key.trim());
                        showAlert('تم حفظ مفتاح المزوّد المخصص', 'success');
                    }
                }
                if (customProviderKeyGroup){
                    customProviderKeyGroup.style.display = 'block';
                    try{ customProviderKey?.focus(); }catch(_){ }
                }
            }
        }catch(_){ }
    });
    aiProviderSelect && aiProviderSelect.addEventListener('change', function(){
        aiProviderPref = this.value || 'none';
        localStorage.setItem('aiProviderPref', aiProviderPref);
        showAlert('تم حفظ مزوّد الذكاء الاصطناعي', 'info');
        try { _updateCustomAIUI(); } catch(_){ }
        // If custom AI selected and no key, prompt once
        try{
            const val = String(aiProviderSelect?.value||'').trim();
            const isCustom = val && !_isBuiltinAI(val);
            if (isCustom){
                const existing = localStorage.getItem(_customAIKeyName(val)) || '';
                if (!existing){
                    const key = prompt(`أدخل API Key لمزوّد الذكاء: ${val}`) || '';
                    if (key.trim()){
                        localStorage.setItem(_customAIKeyName(val), key.trim());
                        showAlert('تم حفظ مفتاح الذكاء الاصطناعي المخصص', 'success');
                    }
                }
                if (customAIKeyGroup){ customAIKeyGroup.style.display = 'block'; try{ customAIProviderKey?.focus(); }catch(_){ } }
            }
        }catch(_){ }
    });
    if (saveCustomProviderKeyBtn){
        saveCustomProviderKeyBtn.addEventListener('click', () => {
            try{
                const name = String(providerSelect?.value||'').trim();
                if (!name || _isBuiltinProvider(name)) { showAlert('اختر مزوّدًا مخصصًا', 'warning'); return; }
                const key = String(customProviderKey?.value||'').trim();
                if (!key){ showAlert('أدخل المفتاح', 'warning'); return; }
                localStorage.setItem(_customProvKeyName(name), key);
                showAlert('تم حفظ مفتاح المزوّد المخصص', 'success');
            }catch(_){ }
        });
    }
    if (saveCustomAIProviderKeyBtn){
        saveCustomAIProviderKeyBtn.addEventListener('click', () => {
            try{
                const name = String(aiProviderSelect?.value||'').trim();
                if (!name || _isBuiltinAI(name)) { showAlert('اختر مزوّد ذكاء مخصص', 'warning'); return; }
                const key = String(customAIProviderKey?.value||'').trim();
                if (!key){ showAlert('أدخل المفتاح', 'warning'); return; }
                localStorage.setItem(_customAIKeyName(name), key);
                showAlert('تم حفظ مفتاح الذكاء الاصطناعي المخصص', 'success');
            }catch(_){ }
        });
    }
    if (addProviderBtn){
        addProviderBtn.addEventListener('click', () => {
            try{
                const name = String(addProviderName?.value||'').trim();
                if (!name) { showAlert('أدخل اسم مزوّد', 'warning'); return; }
                const list = (()=>{ try{ return JSON.parse(localStorage.getItem('custom:providers')||'[]')||[]; }catch(_){ return []; } })();
                if (!list.includes(name)) list.push(name);
                localStorage.setItem('custom:providers', JSON.stringify(list));
                const opt = document.createElement('option'); opt.value=name; opt.textContent=name; if (providerSelect) providerSelect.appendChild(opt);
                try{ providerSelect.value = name; providerPref = name; localStorage.setItem('providerPref', name); }catch(_){ }
                if (addProviderName) addProviderName.value='';
                showAlert('تمت إضافة المزوّد', 'success');
                // Prompt for key once for simplicity
                try{
                    const key = prompt(`أدخل API Key للمزوّد: ${name}`) || '';
                    if (key.trim()){
                        localStorage.setItem(_customProvKeyName(name), key.trim());
                        showAlert('تم حفظ مفتاح المزوّد المخصص', 'success');
                    }
                }catch(_){ }
                try { _updateCustomProviderUI(); customProviderKeyGroup?.scrollIntoView({ behavior:'smooth', block:'nearest' }); customProviderKey?.focus(); } catch(_){ }
            }catch(_){ }
        });
    }
    if (removeProviderBtn){
        removeProviderBtn.addEventListener('click', () => {
            try{
                const val = String(providerSelect?.value||'').trim();
                if (!val){ showAlert('اختر مزوّدًا لإزالته', 'info'); return; }
                const builtins = new Set(['auto','finnhub','marketstack']);
                if (builtins.has(val)) { showAlert('لا يمكن إزالة المزوّدات الأساسية', 'warning'); return; }
                const ok = confirm(`هل تريد إزالة المزوّد: ${val}؟`);
                if (!ok) return;
                const list = (()=>{ try{ return JSON.parse(localStorage.getItem('custom:providers')||'[]')||[]; }catch(_){ return []; } })();
                const next = list.filter(x => String(x) !== val);
                localStorage.setItem('custom:providers', JSON.stringify(next));
                try { Array.from(providerSelect.options).forEach(o=>{ if (o.value===val) o.remove(); }); } catch(_){ }
                try { providerSelect.value = 'auto'; providerPref = 'auto'; localStorage.setItem('providerPref','auto'); } catch(_){ }
                showAlert('تمت الإزالة', 'success');
            }catch(_){ }
        });
    }
    if (addAIProviderBtn){
        addAIProviderBtn.addEventListener('click', () => {
            try{
                const name = String(addAIProviderName?.value||'').trim();
                if (!name) { showAlert('أدخل اسم مزوّد ذكاء اصطناعي', 'warning'); return; }
                const list = (()=>{ try{ return JSON.parse(localStorage.getItem('custom:aiProviders')||'[]')||[]; }catch(_){ return []; } })();
                if (!list.includes(name)) list.push(name);
                localStorage.setItem('custom:aiProviders', JSON.stringify(list));
                const opt = document.createElement('option'); opt.value=name; opt.textContent=name; if (aiProviderSelect) aiProviderSelect.appendChild(opt);
                try{ aiProviderSelect.value = name; aiProviderPref = name; localStorage.setItem('aiProviderPref', name); }catch(_){ }
                if (addAIProviderName) addAIProviderName.value='';
                showAlert('تمت إضافة مزوّد الذكاء الاصطناعي', 'success');
                // Prompt for key for simplicity
                try{
                    const key = prompt(`أدخل API Key لمزوّد الذكاء: ${name}`) || '';
                    if (key.trim()){
                        localStorage.setItem(_customAIKeyName(name), key.trim());
                        showAlert('تم حفظ مفتاح الذكاء الاصطناعي المخصص', 'success');
                    }
                }catch(_){ }
                try { _updateCustomAIUI(); customAIKeyGroup?.scrollIntoView({ behavior:'smooth', block:'nearest' }); customAIProviderKey?.focus(); } catch(_){ }
            }catch(_){ }
        });
    }
    if (removeAIProviderBtn){
        removeAIProviderBtn.addEventListener('click', () => {
            try{
                const val = String(aiProviderSelect?.value||'').trim();
                if (!val){ showAlert('اختر مزوّد ذكاء لإزالته', 'info'); return; }
                const builtins = new Set(['none','openai','deepseek','gemini']);
                if (builtins.has(val)) { showAlert('لا يمكن إزالة المزوّدات الأساسية', 'warning'); return; }
                const ok = confirm(`هل تريد إزالة مزوّد الذكاء: ${val}؟`);
                if (!ok) return;
                const list = (()=>{ try{ return JSON.parse(localStorage.getItem('custom:aiProviders')||'[]')||[]; }catch(_){ return []; } })();
                const next = list.filter(x => String(x) !== val);
                localStorage.setItem('custom:aiProviders', JSON.stringify(next));
                try { Array.from(aiProviderSelect.options).forEach(o=>{ if (o.value===val) o.remove(); }); } catch(_){ }
                try { aiProviderSelect.value = 'none'; aiProviderPref = 'none'; localStorage.setItem('aiProviderPref','none'); } catch(_){ }
                showAlert('تمت الإزالة', 'success');
            }catch(_){ }
        });
    }
    searchBtn.addEventListener('click', searchStocks);
    stockSearch.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const q = _normalizeArabicDigits(stockSearch.value||'').trim();
            if (q.length >= 2) searchStocks();
            else try{ searchResults.innerHTML=''; }catch(_){ }
        }
    });
    // Debounced search on typing
    function debounce(fn, delay){
        let t; return function(){ clearTimeout(t); const args = arguments; t = setTimeout(() => fn.apply(this, args), delay); };
    }
    const debouncedSearch = debounce(() => {
        const q = _normalizeArabicDigits(stockSearch.value||'').trim();
        if (q.length >= 2) searchStocks();
        else { try { searchResults.innerHTML = ''; } catch(_){ } }
    }, 300);
    stockSearch.addEventListener('input', debouncedSearch);
    loadHistoryBtn.addEventListener('click', async () => {
        try {
            _allowOnce = true;
            await loadHistoricalData();
        } finally {
            _allowOnce = false;
        }
    });
    
    // Initialize the application
    updateWatchlistDisplay();
    if (watchlist.length > 0) {
        // Load the first stock in the watchlist
        loadStockData(watchlist[0]);
    }
    
    // Functions
    function _listSavedAIForSymbol(sym){
        const arr = [];
        try{
            const symUp = String(sym||'').toUpperCase();
            for (let i=0;i<localStorage.length;i++){
                const k = localStorage.key(i);
                if (!k || !k.startsWith('ai:')) continue;
                const raw = localStorage.getItem(k);
                let obj = null; try{ obj = JSON.parse(raw||'null'); }catch(_){ }
                const parts = k.split(':')[1].split('|');
                const keySym = parts[0];
                if (String(keySym||'').toUpperCase() !== symUp) continue;
                const sDate = parts[1]||''; const eDate = parts[2]||'';
                const ts = obj && obj.t ? Number(obj.t) : 0;
                const when = ts ? new Date(ts).toLocaleString('ar-SA') : '';
                const provider = obj && obj.provider ? obj.provider : '';
                arr.push({ key:k, sDate, eDate, when, ts, provider, text: obj?.text||'', reco: obj?.reco||null });
            }
            arr.sort((a,b)=> b.ts - a.ts);
        }catch(_){ }
        return arr;
    }
    function _refreshAiSavedList(){
        if (!aiSavedList) return;
        aiSavedList.innerHTML = '<option value="">— لا توجد تحليلات محفوظة —</option>';
        if (!currentStock) return;
        const items = _listSavedAIForSymbol(currentStock.symbol);
        for (const it of items){
            const opt = document.createElement('option');
            opt.value = it.key;
            opt.textContent = `${it.sDate} → ${it.eDate} • ${it.provider||'محلي'} • ${it.when}`;
            aiSavedList.appendChild(opt);
        }
    }
    function getActiveKeys(){
        // Prefer per-provider keys; fallback to legacy apiKey
        const fh = (apiKeyFinnhubLS || '').trim();
        const ms = (apiKeyMarketstackLS || '').trim();
        const legacy = (apiKey || '').trim();
        return { finnhub: fh || legacy, marketstack: ms || legacy };
    }
    function isRealApiEnabled() {
        try {
            if (!apiToggle || !apiToggle.checked) return false;
            const keys = getActiveKeys();
            const valid = k => k && k.toLowerCase() !== 'demo' && k.length >= 10;
            if (providerPref === 'finnhub') return valid(keys.finnhub);
            if (providerPref === 'marketstack') return valid(keys.marketstack);
            return valid(keys.finnhub) || valid(keys.marketstack);
        } catch { return false; }
    }
    function getTokenFor(provider){
        const keys = getActiveKeys();
        const valid = k => k && k.toLowerCase() !== 'demo' && k.length >= 10 ? k : '';
        if (provider === 'finnhub') return valid(keys.finnhub);
        if (provider === 'marketstack') return valid(keys.marketstack);
        // auto: prefer finnhub if valid else marketstack
        return valid(keys.finnhub) || valid(keys.marketstack) || '';
    }
    // Fetch helper: try direct, then CORS fallback via allorigins for Marketstack
    async function fetchMarketstack(msUrl){
        if (!_quotaOk('marketstack')) throw new Error('marketstack quota backoff');
        try {
            const bucket = msUrl.includes('/tickers') ? 'marketstack-search' : (msUrl.includes('/eod/latest') ? 'marketstack-quote' : 'marketstack-hist');
            const r = await _throttledFetch(msUrl, {}, bucket, 800);
            if (r.ok) return r;
            if (r.status===429 || r.status===403) { _tripQuota('marketstack'); }
            throw new Error('HTTP ' + r.status);
        } catch (e) {
            try {
                const proxied = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(msUrl);
                const r2 = await _throttledFetch(proxied, {}, 'marketstack-proxy', 800);
                if (!r2.ok) { if (r2.status===429 || r2.status===403) { _tripQuota('marketstack'); } throw new Error('Proxy HTTP ' + r2.status); }
                return r2;
            } catch (e2) {
                throw e2;
            }
        }
    }
    function generateSymbolVariants(symbol){
        const s = (symbol||'').trim();
        const up = s.toUpperCase();
        const variants = new Set();
        variants.add(up);
        if (up.endsWith('.SR')) {
            const core = up.replace(/\.SR$/,'');
            variants.add(core);              // 1120
            variants.add(`XSAU:${core}`);    // XSAU:1120
        }
        // Some providers use MIC prefix even if .SR not present
        variants.add(`XSAU:${up}`);
        return Array.from(variants);
    }
    let _allowOnce = false;
    function _networkAllowed(){
        try {
            if (_allowOnce) return true;
            if (autoRefreshToggle && autoRefreshToggle.checked) return true; // legacy
            if (autoRefreshSelect && Number(autoRefreshSelect.value) > 0) return true;
        } catch(_){ }
        return false;
    }
    // Strict network gate for API domains
    try {
        const _origFetch = window.fetch.bind(window);
        window.fetch = async (input, init) => {
            try {
                const url = typeof input === 'string' ? input : (input && input.url) || '';
                const isApi = /finnhub\.io|api\.marketstack\.com|api\.allorigins\.win|api\.openai\.com|api\.deepseek\.com|generativelanguage\.googleapis\.com/i.test(url);
                if (isApi && !_networkAllowed()) {
                    throw new Error('network disabled');
                }
            } catch(_) {}
            return _origFetch(input, init);
        };
    } catch(_) {}

    function isAIEnabled(){
        try{
            if (!aiProviderPref || aiProviderPref==='none') return false;
            const hasOpenAI = apiKeyOpenAILS && apiKeyOpenAILS.length>=10;
            const hasDeepSeek = apiKeyDeepSeekLS && apiKeyDeepSeekLS.length>=10;
            const hasGemini = apiKeyGeminiLS && apiKeyGeminiLS.length>=10;
            if (aiProviderPref==='openai') return !!hasOpenAI;
            if (aiProviderPref==='deepseek') return !!hasDeepSeek;
            if (aiProviderPref==='gemini') return !!hasGemini;
            // أي اسم مخصص يعامل كـ Auto: فعّل إذا توفّر أي مزوّد
            return !!(hasOpenAI || hasDeepSeek || hasGemini);
        }catch(_){ return false; }
    }

    function _localAIAnalysis(){
        try{
            if (!currentStock) return 'لا يوجد سهم محدد.';
            const sym = currentStock.symbol;
            const dispName = resolveDisplayName(sym, currentStock.name||sym);
            const q = (()=>{ try{ const s=JSON.parse(localStorage.getItem(`lastQuote:${sym}`)||'null'); return s&&s.d?s.d:null;}catch(_){return null;} })();
            const sDate = startDateInput.value || new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
            const eDate = endDateInput.value || new Date().toISOString().split('T')[0];
            const histKeyLS = `hist:${sym}|${sDate}|${eDate}`;
            const hist = (()=>{ try{ const s=JSON.parse(localStorage.getItem(histKeyLS)||'null'); return s&&Array.isArray(s.d)? s.d.slice(-120): []; }catch(_){ return []; } })();
            const closes = hist.map(r=>Number(r.close)).filter(x=>!isNaN(x));
            const last = closes[closes.length-1];
            const prev = closes[closes.length-2];
            const dayChange = (last!=null && prev!=null) ? (last-prev) : null;
            const ma50v = parseFloat(ma50El?.textContent||'');
            const ma200v = parseFloat(ma200El?.textContent||'');
            const rsiv = parseFloat(rsiEl?.textContent||'');
            const adxv = parseFloat(adxEl?.textContent||'');
            const hints = [];
            if (!isNaN(ma50v) && !isNaN(ma200v)) {
                hints.push(ma50v>ma200v ? 'تقاطع إيجابي (MA50 فوق MA200)' : 'تقاطع سلبي (MA50 تحت MA200)');
            }
            if (!isNaN(rsiv)) {
                if (rsiv>70) hints.push('تشبع شرائي (RSI>70)');
                else if (rsiv<30) hints.push('تشبع بيعي (RSI<30)');
                else hints.push('RSI متوازن');
            }
            if (!isNaN(adxv)) {
                hints.push(adxv>25 ? 'قوة اتجاه ملحوظة (ADX>25)' : 'اتجاه ضعيف (ADX<=25)');
            }
            const trend = (dayChange!=null) ? (dayChange>0 ? 'ارتفاع يومي طفيف' : 'انخفاض يومي طفيف') : 'غير محدد';
            const priceLine = q ? `السعر الحالي: ${q.price} (${Number(q.change)>=0?'+':''}${Number(q.change)} | ${Number(q.changePercent).toFixed(2)}%)` : 'السعر الحالي غير متاح';
            const support = closes.length? Math.min(...closes.slice(-20)).toFixed(2):'-';
            const resist = closes.length? Math.max(...closes.slice(-20)).toFixed(2):'-';
            return `تحليل محلي — لا توجد نتيجة من مزوّد الذكاء الاصطناعي
السهم: ${dispName} (${sym})
${priceLine}
الاتجاه: ${trend}
مستويات تقريبية: دعم ~ ${support} ، مقاومة ~ ${resist}
ملاحظات: ${hints.join('، ')}
تنبيه: هذا تحليل تقريبي آلي للتجربة وليس توصية استثمارية.`;
        }catch(_){ return 'تعذر توليد تحليل محلي.'; }
    }

    async function _callOpenAI(prompt){
        const models = ['gpt-4o-mini','gpt-4o-mini-2024-07-18','gpt-4o','gpt-3.5-turbo'];
        for (const m of models){
            const r = await fetch('https://api.openai.com/v1/chat/completions', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':`Bearer ${apiKeyOpenAILS}`}, body: JSON.stringify({ model:m, messages:[{role:'system', content:'أنت محلل أسهم عربي مختصر.'},{role:'user', content: prompt}], temperature:0.3, max_tokens:700 }) });
            if (!r.ok) { continue; }
            const j = await r.json();
            const text = j?.choices?.[0]?.message?.content || '';
            if (text) return text;
        }
        throw new Error('OpenAI no result');
    }
    async function _callDeepSeek(prompt){
        const r = await fetch('https://api.deepseek.com/chat/completions', { method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':`Bearer ${apiKeyDeepSeekLS}`}, body: JSON.stringify({ model:'deepseek-chat', messages:[{role:'system', content:'أنت محلل أسهم عربي مختصر.'},{role:'user', content: prompt}], temperature:0.3, max_tokens:700 }) });
        if (!r.ok) throw new Error('DeepSeek http');
        const j = await r.json();
        const text = j?.choices?.[0]?.message?.content || '';
        if (text) return text; throw new Error('DeepSeek no result');
    }
    async function _callGemini(prompt){
        const models = ['gemini-1.5-flash','gemini-1.5-flash-8b','gemini-1.5-pro'];
        for (const m of models){
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKeyGeminiLS)}`;
            const r = await fetch(url, { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify({ contents:[{ parts:[{text: 'أنت محلل أسهم عربي مختصر.'},{text: prompt}] }] }) });
            if (!r.ok) { continue; }
            const j = await r.json();
            const text = j?.candidates?.[0]?.content?.parts?.map(p=>p.text).join('') || '';
            if (text) return text;
        }
        throw new Error('Gemini no result');
    }
    async function analyzeWithAI(){
        if (!currentStock) { showAlert('اختر سهمًا أولاً', 'warning'); return; }
        if (!isAIEnabled()) { showAlert('فعل مزوّد الذكاء الاصطناعي وأدخل المفتاح', 'warning'); return; }
        try{
            if (aiAnalysisOutput) aiAnalysisOutput.textContent = '...جاري التحليل';
            try { const errEl = document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent = ''; } catch(_){ }
            const sym = currentStock.symbol;
            const quote = (()=>{ try{ const s=JSON.parse(localStorage.getItem(`lastQuote:${sym}`)||'null'); return s&&s.d?s.d:null;}catch(_){return null;} })();
            let sDate = startDateInput.value || new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
            let eDate = endDateInput.value || new Date().toISOString().split('T')[0];
            // If inputs were empty, set them so the same key is used after refresh
            try{
                if (startDateInput && !startDateInput.value){ startDateInput.value = sDate; localStorage.setItem('lastDateStart', sDate); }
                if (endDateInput && !endDateInput.value){ endDateInput.value = eDate; localStorage.setItem('lastDateEnd', eDate); }
            }catch(_){ }
            const histKeyLS = `hist:${sym}|${sDate}|${eDate}`;
            const hist = (()=>{ try{ const s=JSON.parse(localStorage.getItem(histKeyLS)||'null'); return s&&Array.isArray(s.d)? s.d.slice(-120): []; }catch(_){ return []; } })();
            const ta = { ma50: ma50El?.textContent||'', ma200: ma200El?.textContent||'', rsi: rsiEl?.textContent||'', adx: adxEl?.textContent||'', volTrend: document.getElementById('volTrend')?.textContent||'', sentiment: document.getElementById('sentiment')?.textContent||'' };
            const dispName = resolveDisplayName(sym, currentStock.name||sym);
            const prompt = `حلّل السهم السعودي التالي باختصار وبنقاط واضحة:
الاسم: ${dispName}
الرمز: ${sym}
السعر الحالي: ${quote?quote.price:'-'} (تغير: ${quote?quote.change:'-'} | نسبة: ${quote?quote.changePercent:'-' }%)
مؤشرات: MA50=${ta.ma50}, MA200=${ta.ma200}, RSI=${ta.rsi}, ADX=${ta.adx}, حجم=${ta.volTrend}
الفترة: ${sDate} → ${eDate}
سلسلة الإغلاق (آخر 30 يومًا إذا وُجدت): ${hist.slice(-30).map(r=>r.close).join(', ')}
أعطني:
- اتجاه عام (قصير/متوسط)
- مستويات دعم/مقاومة تقريبية
- ملاحظة عن الزخم والحجم
- تذكير أن هذا ليس توصية استثمارية`;
            _allowOnce = true;
            let text='';
            const order = [];
            const hasOpenAI = !!(apiKeyOpenAILS && apiKeyOpenAILS.length>=10);
            const hasDeepSeek = !!(apiKeyDeepSeekLS && apiKeyDeepSeekLS.length>=10);
            const hasGemini = !!(apiKeyGeminiLS && apiKeyGeminiLS.length>=10);
            // start with selected
            if (aiProviderPref==='openai' && hasOpenAI) order.push('openai');
            if (aiProviderPref==='deepseek' && hasDeepSeek) order.push('deepseek');
            if (aiProviderPref==='gemini' && hasGemini) order.push('gemini');
            // then preferred fallback: Gemini -> OpenAI -> DeepSeek
            if (hasGemini && !order.includes('gemini')) order.push('gemini');
            if (hasOpenAI && !order.includes('openai')) order.push('openai');
            if (hasDeepSeek && !order.includes('deepseek')) order.push('deepseek');
            let lastErr = '';
            let usedProvider = '';
            for (const p of order){
                try{
                    if (p==='openai') { text = await _callOpenAI(prompt); usedProvider='OpenAI'; }
                    else if (p==='gemini') { text = await _callGemini(prompt); usedProvider='Gemini'; }
                    else if (p==='deepseek') { text = await _callDeepSeek(prompt); usedProvider='DeepSeek'; }
                    if (text) break;
                } catch(e){ lastErr = String(e&&e.message||e); continue; }
            }
            if (!text) text = _localAIAnalysis();
            if (aiAnalysisOutput) aiAnalysisOutput.textContent = text + (usedProvider? `\n\n【${usedProvider}】` : '');
            // derive recommendation
            const hints = _deriveHeuristicReco();
            const reco = _deriveAIRecoFromText(text, hints) || hints;
            _renderAIReco(reco);
            // persist analysis with current date range
            try{ if (currentStock){ _saveAIAnalysis(currentStock.symbol, sDate, eDate, usedProvider, text, reco); _refreshAiSavedList(); } }catch(_){ }
            try { const errEl = document.getElementById('aiAnalysisError'); if (errEl && lastErr && !usedProvider) errEl.textContent = lastErr; } catch(_){ }
        }catch(e){ console.error(e); showAlert('تعذر إجراء التحليل العميق للأسهم — تم عرض تحليل محلي بديل', 'warning'); if (aiAnalysisOutput) aiAnalysisOutput.textContent = _localAIAnalysis(); }
        finally { _allowOnce = false; }
    }

    // Restore last date range on load and persist on change
    try {
        const sLS = localStorage.getItem('lastDateStart');
        const eLS = localStorage.getItem('lastDateEnd');
        if (startDateInput && sLS) startDateInput.value = sLS;
        if (endDateInput && eLS) endDateInput.value = eLS;
        if (startDateInput) startDateInput.addEventListener('change', () => {
            try{ localStorage.setItem('lastDateStart', startDateInput.value||''); }catch(_){ }
        });
        if (endDateInput) endDateInput.addEventListener('change', () => {
            try{ localStorage.setItem('lastDateEnd', endDateInput.value||''); }catch(_){ }
        });
    } catch(_){ }

    if (aiAnalyzeBtn){ aiAnalyzeBtn.addEventListener('click', analyzeWithAI); }
    try{
        const aiRecallBtn = document.getElementById('aiRecallBtn');
        if (aiRecallBtn){
            aiRecallBtn.addEventListener('click', () => {
                try{
                    if (!currentStock) { showAlert('اختر سهمًا أولاً', 'warning'); return; }
                    const sym = currentStock.symbol;
                    const sDate = startDateInput.value || localStorage.getItem('lastDateStart') || '';
                    const eDate = endDateInput.value || localStorage.getItem('lastDateEnd') || '';
                    const aiSaved = _loadAIAnalysis(sym, sDate, eDate);
                    if (aiSaved && aiAnalysisOutput){
                        const ts = new Date(aiSaved.t).toLocaleString('ar-SA-u-ca-gregory');
                        aiAnalysisOutput.textContent = `${aiSaved.text}${aiSaved.provider? `\n\n【${aiSaved.provider}】` : ''}`;
                        const errEl = document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent = `آخر تحليل محفوظ: ${ts}`;
                        _renderAIReco(aiSaved.reco||null);
                    } else {
                        showAlert('لا يوجد تحليل محفوظ للنطاق الحالي', 'info');
                    }
                }catch(_){ }
            });
        }
    }catch(_){ }
    async function fetchLiveQuote(symbol) {
        if (!_networkAllowed()) {
            try{
                const stored = JSON.parse(localStorage.getItem(`lastQuote:${symbol}`) || 'null');
                if (stored && stored.d) { return stored.d; }
            }catch(_){ }
            throw new Error('network disabled');
        }
        // Decide single provider only
        let prov = providerPref;
        // After Riyadh close, prefer Marketstack EOD if key available
        if (_isRiyadhMarketClosedNow() && getTokenFor('marketstack')) {
            prov = 'marketstack';
        } else if (prov === 'auto' || (prov !== 'finnhub' && prov !== 'marketstack')) {
            prov = getTokenFor('finnhub') ? 'finnhub' : (getTokenFor('marketstack') ? 'marketstack' : 'finnhub');
        }
        if (!_quotaOk(prov)) throw new Error(prov + ' quota backoff');
        const token = getTokenFor(prov);
        if (!token) throw new Error('No token for ' + prov);
        if (prov === 'finnhub') {
            const cacheK = `fh:${symbol}`;
            const cached = _cacheGet(_quoteCache, cacheK, 15000);
            if (cached) return cached;
            const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(token)}`;
            const res = await _throttledFetch(url, {}, 'finnhub-quote', 1200);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const q = await res.json();
            const price = Number(q.c || 0);
            const change = Number(q.d ?? (price - Number(q.pc || 0)));
            const changePercent = Number(q.dp ?? (q.pc ? ((price - q.pc) / q.pc) * 100 : 0));
            const high = Number(q.h || price);
            const low = Number(q.l || price);
            if (!isNaN(price) && price > 0) {
                const d = { price, change, changePercent, high, low };
                try { d.asOf = _riyadhTodayStr(); d.isEOD = _isRiyadhMarketClosedNow(); } catch(_){ }
                _cacheSet(_quoteCache, cacheK, d);
                return d;
            }
            throw new Error('No data from Finnhub');
        } else {
            const remembered = _resolvedMsVariant.get(symbol);
            const primary = remembered || symbol; // single try only
            const msUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${encodeURIComponent(token)}&symbols=${encodeURIComponent(primary)}`;
            const msRes = await fetchMarketstack(msUrl);
            if (!msRes.ok) throw new Error('HTTP ' + msRes.status);
            const msJson = await msRes.json();
            const item = msJson && (msJson.data?.[0] || msJson['data']?.[0]);
            if (item && (item.close != null || item.last != null)) {
                const price = Number(item.close ?? item.last);
                const open = Number(item.open ?? price);
                const high = Number(item.high ?? price);
                const low = Number(item.low ?? price);
                const change = price - open;
                const changePercent = open ? (change / open) * 100 : 0;
                const d = { price, change, changePercent, high, low };
                try { d.asOf = String(item.date || item['date']).slice(0,10); d.isEOD = true; } catch(_){ }
                _cacheSet(_quoteCache, `ms:${symbol}`, d);
                if (!remembered) _resolvedMsVariant.set(symbol, primary);
                return d;
            }
            throw new Error('No data from Marketstack');
        }
    }
    function toggleApiKeyInput() {
        apiKeyContainer.style.display = this.checked ? 'block' : 'none';
        apiKeyInput.removeAttribute('disabled');
        apiKeyInput.removeAttribute('readonly');
        saveApiKeyBtn.disabled = false;
        saveApiKeyBtn.style.display = 'inline-block';
        if (this.checked) {
            setTimeout(() => { try { apiKeyInput.focus(); apiKeyInput.select(); } catch(_){} }, 0);
        } else {
            apiKey = '';
            apiKeyInput.value = '';
            localStorage.removeItem('apiKey');
        }
    }
    
    function saveApiKey() {
        let val = apiKeyInput.value.trim();
        if (!val) {
            try {
                const entered = prompt('أدخل مفتاح API الخاص بك:', '');
                if (entered !== null) val = String(entered).trim();
            } catch(_) {}
        }
        if (val) {
            apiKey = val;
            apiKeyInput.value = val;
            localStorage.setItem('apiKey', val);
            showAlert('تم حفظ مفتاح API بنجاح', 'success');
            apiKeyContainer.style.display = apiToggle.checked ? 'block' : 'none';
        } else {
            showAlert('الرجاء إدخال مفتاح API صالح', 'danger');
        }
    }
    function saveApiKeyFinnhub(){
        try{
            const v = (apiKeyFinnhubInput.value || '').trim();
            if (!v) { showAlert('الرجاء إدخال مفتاح Finnhub', 'warning'); return; }
            apiKeyFinnhubLS = v; localStorage.setItem('apiKey_finnhub', v);
            showAlert('تم حفظ مفتاح Finnhub', 'success');
        } catch(e) { console.error(e); }
    }
    function saveApiKeyMarketstack(){
        try{
            const v = (apiKeyMarketstackInput.value || '').trim();
            if (!v) { showAlert('الرجاء إدخال مفتاح Marketstack', 'warning'); return; }
            apiKeyMarketstackLS = v; localStorage.setItem('apiKey_marketstack', v);
            showAlert('تم حفظ مفتاح Marketstack', 'success');
        } catch(e) { console.error(e); }
    }
    function saveApiKeyOpenAI(){ try{ const v=(apiKeyOpenAIInput.value||'').trim(); if(!v){ showAlert('أدخل مفتاح OpenAI','warning'); return;} apiKeyOpenAILS=v; localStorage.setItem('apiKey_openai', v); showAlert('تم حفظ مفتاح OpenAI','success'); }catch(e){}}
    function saveApiKeyDeepSeek(){ try{ const v=(apiKeyDeepSeekInput.value||'').trim(); if(!v){ showAlert('أدخل مفتاح DeepSeek','warning'); return;} apiKeyDeepSeekLS=v; localStorage.setItem('apiKey_deepseek', v); showAlert('تم حفظ مفتاح DeepSeek','success'); }catch(e){}}
    function saveApiKeyGemini(){ try{ const v=(apiKeyGeminiInput.value||'').trim(); if(!v){ showAlert('أدخل مفتاح Gemini','warning'); return;} apiKeyGeminiLS=v; localStorage.setItem('apiKey_gemini', v); showAlert('تم حفظ مفتاح Gemini','success'); }catch(e){}}
    
    let _apiWarned = false;
    function warnOnce(msg){
        try {
            if (_apiWarned) return; _apiWarned = true;
            showAlert(msg, 'warning');
            setTimeout(() => { _apiWarned = false; }, 6000);
        } catch(_) {}
    }

    // --- Market (XSAU) helpers ---
    function _normalizeSaudiSymbol(sym){
        try{
            if (!sym) return '';
            let s = String(sym).toUpperCase().trim();
            // Common odd variants
            // SR.2050 -> 2050.SR
            let m = s.match(/^SR\.(\d{3,6})$/); if (m) return `${m[1]}.SR`;
            // SR2050 -> 2050.SR
            m = s.match(/^SR(\d{3,6})$/); if (m) return `${m[1]}.SR`;
            // 2050SR or 2050 SR -> 2050.SR
            m = s.match(/^(\d{3,6})\s*SR$/); if (m) return `${m[1]}.SR`;
            // XSAU.2050 -> 2050.SR
            m = s.match(/^XSAU\.(\d{3,6})$/); if (m) return `${m[1]}.SR`;
            // 2050.XSAU -> 2050.SR
            if (/\.XSAU$/.test(s)) {
                const core = s.replace(/\.XSAU$/, '');
                return /^\d{3,6}$/.test(core) ? `${core}.SR` : `${core}.SR`;
            }
            // XSAU:2050 -> 2050.SR (and similar MIC:CODE patterns)
            if (/:/.test(s)){
                const parts = s.split(':');
                const code = (parts[1]||'').trim() || parts[0];
                const num = (code.match(/\d{3,6}/)||[])[0] || code;
                return /^\d{3,6}$/.test(num) ? `${num}.SR` : `${num}.SR`;
            }
            // Already normalized
            if (/^\d{3,6}\.SR$/.test(s)) return s;
            // Bare number -> add .SR
            if (/^\d{3,6}$/.test(s)) return `${s}.SR`;
            return s;
        }catch(_){ return String(sym||''); }
    }
    function _renderMarketList(items){
        if (!marketListEl) return;
        marketListEl.innerHTML = '';
        if (!items || !items.length){
            marketListEl.innerHTML = '<div class="list-group-item text-muted">لا توجد بيانات</div>';
            return;
        }
        const q = (marketSearchInput?.value || '').trim().toLowerCase();
        const filtered = q ? items.filter(it => (it.symbol||'').toLowerCase().includes(q) || (it.name||'').toLowerCase().includes(q)) : items;
        filtered.forEach(it => {
            const dispName = resolveDisplayName(it.symbol, it.name || it.symbol);
            const row = document.createElement('div');
            row.className = 'list-group-item d-flex justify-content-between align-items-center';
            const left = document.createElement('div');
            left.innerHTML = `<strong>${dispName}</strong> <span class="text-muted"> • </span> <span>${it.symbol}</span>`;
            const btn = document.createElement('button');
            btn.className = 'btn btn-sm btn-primary';
            btn.textContent = 'إضافة إلى المتابعة';
            btn.addEventListener('click', () => {
                if (!watchlist.some(s=> s.symbol===it.symbol)){
                    watchlist.push({ symbol: it.symbol, name: dispName });
                    localStorage.setItem('watchlist', JSON.stringify(watchlist));
                    updateWatchlistDisplay();
                }
            });
            row.appendChild(left);
            row.appendChild(btn);
            marketListEl.appendChild(row);
        });
    }
    if (deleteConfirmBtn){
        deleteConfirmBtn.addEventListener('click', () => {
            try{
                if (!_pendingDeleteSymbol) return;
                const sym = _pendingDeleteSymbol;
                watchlist = watchlist.filter(w => w.symbol !== sym);
                localStorage.setItem('watchlist', JSON.stringify(watchlist));
                updateWatchlistDisplay();
                if (currentStock && currentStock.symbol === sym) { clearStockDisplay(); }
            } catch(_){ }
            finally {
                try{ if (deleteConfirmModalEl && window.bootstrap && bootstrap.Modal){ bootstrap.Modal.getOrCreateInstance(deleteConfirmModalEl).hide(); } } catch(_){ }
                _pendingDeleteSymbol = '';
            }
        });
    }
    async function _fetchXsauTickersOnce(){
        const token = getTokenFor('marketstack');
        if (!token){ showAlert('يجب إدخال مفتاح Marketstack أولاً', 'warning'); return []; }
        const limit = 5000;
        const url = `https://api.marketstack.com/v1/tickers?access_key=${encodeURIComponent(token)}&exchange=XSAU&limit=${limit}&offset=0`;
        if (marketStatusEl) marketStatusEl.textContent = 'جلب دفعة واحدة لجميع الرموز...';
        const res = await _dedup('xsau:once', () => _throttledFetch(url, {}, 'marketstack-xsau', 1200).then(r => r.ok ? r : fetchMarketstack(url)));
        if (!res.ok){ if (marketStatusEl) marketStatusEl.textContent = 'تعذر الجلب الدفعي، سيتم المحاولة بطريقة الصفحات'; return []; }
        const js = await res.json();
        const data = Array.isArray(js?.data) ? js.data : [];
        const mapped = data.map(d => {
            const sym = _normalizeSaudiSymbol(d.symbol || d['symbol']);
            const nm = d.name || d['name'] || '';
            const arName = resolveDisplayName(sym, nm || sym);
            return { symbol: sym, name: arName };
        }).filter(it => it.symbol);
        // de-duplicate
        const uniq = [];
        const seen = new Set();
        mapped.forEach(it=>{ if (!seen.has(it.symbol)){ seen.add(it.symbol); uniq.push({ symbol: it.symbol, name: resolveDisplayName(it.symbol, it.name || it.symbol) }); } });
        if (marketStatusEl) marketStatusEl.textContent = `تم الجلب: ${uniq.length} رمز (دفعة واحدة)`;
        try { localStorage.setItem('market:xsau:list', JSON.stringify({ d: uniq, t: Date.now() })); } catch(_){ }
        return uniq;
    }
    async function _fetchXsauTickersAuto(){
        try{
            const once = await _fetchXsauTickersOnce();
            if (Array.isArray(once) && once.length) return once;
        } catch(_){ }
        return await _fetchXsauTickersPaged();
    }
    async function _fetchXsauTickersPaged(){
        const token = getTokenFor('marketstack');
        if (!token){ showAlert('يجب إدخال مفتاح Marketstack أولاً', 'warning'); return []; }
        const out = [];
        let offset = 0;
        const limit = 100; // Marketstack pagination
        let page = 0;
        while(true){
            const url = `https://api.marketstack.com/v1/tickers?access_key=${encodeURIComponent(token)}&exchange=XSAU&limit=${limit}&offset=${offset}`;
            if (marketStatusEl) marketStatusEl.textContent = `جلب الصفحة ${page+1} (من ${offset} إلى ${offset+limit-1})...`;
            const res = await _dedup(`xsau:${offset}`, () => _throttledFetch(url, {}, 'marketstack-xsau', 1200).then(r => r.ok ? r : fetchMarketstack(url)));
            if (!res.ok){ break; }
            const js = await res.json();
            const data = Array.isArray(js?.data) ? js.data : [];
            const mapped = data.map(d => {
                const sym = _normalizeSaudiSymbol(d.symbol || d['symbol']);
                const nm = d.name || d['name'] || '';
                // Force Arabic display name if available
                const arName = resolveDisplayName(sym, nm || sym);
                return { symbol: sym, name: arName };
            });
            const cleaned = mapped.filter(it => it.symbol);
            out.push(...cleaned);
            if (cleaned.length < limit) break; // last page
            offset += limit; page += 1;
            if (offset >= 2000) break; // safety cap
        }
        // de-duplicate by symbol
        const uniq = [];
        const seen = new Set();
        out.forEach(it=>{ if (!seen.has(it.symbol)){ seen.add(it.symbol); uniq.push({ symbol: it.symbol, name: resolveDisplayName(it.symbol, it.name || it.symbol) }); } });
        if (marketStatusEl) marketStatusEl.textContent = `تم الجلب: ${uniq.length} رمز`;
        try { localStorage.setItem('market:xsau:list', JSON.stringify({ d: uniq, t: Date.now() })); } catch(_){ }
        return uniq;
    }
    if (fetchMarketXsauBtn){
        fetchMarketXsauBtn.addEventListener('click', async () => {
            try{
                if (!isRealApiEnabled()) { showAlert('فعّل API واختر Marketstack لإتمام الجلب', 'warning'); return; }
                _allowOnce = true; // temporarily allow network for this fetch
                const list = await _fetchXsauTickersAuto();
                _renderMarketList(list);
            } catch(e){ console.error(e); showAlert('تعذر جلب قائمة السوق', 'danger'); }
            finally { _allowOnce = false; }
        });
    }
    if (marketSearchInput){
        marketSearchInput.addEventListener('input', () => {
            try{
                const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
                const list = cached && Array.isArray(cached.d) ? cached.d : [];
                _renderMarketList(list);
            } catch(_){ }
        });
    }
    if (batchRefreshWatchlistBtn){
        batchRefreshWatchlistBtn.addEventListener('click', async () => {
            try{
                const prev = batchRefreshWatchlistBtn.innerHTML;
                batchRefreshWatchlistBtn.disabled = true;
                batchRefreshWatchlistBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
                _allowOnce = true;
                await refreshWatchlistQuotesBatch();
                batchRefreshWatchlistBtn.innerHTML = prev;
            } catch(_){ }
            finally { batchRefreshWatchlistBtn.disabled = false; _allowOnce = false; }
        });
    }
    if (saveMarketXsauBtn){
        saveMarketXsauBtn.addEventListener('click', () => {
            try{
                const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
                if (cached && Array.isArray(cached.d) && cached.d.length){ showAlert('تم حفظ السوق مسبقًا', 'info'); return; }
                showAlert('لا توجد بيانات لحفظها، اضغط "تحميل السوق" أولاً', 'warning');
            } catch(_){ }
        });
    }

    // Render cached market list on Market tab show (no network)
    if (marketTabBtn){
        marketTabBtn.addEventListener('shown.bs.tab', () => {
            try{
                const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
                const list = cached && Array.isArray(cached.d) ? cached.d : [];
                _renderMarketList(list);
                if (marketStatusEl) marketStatusEl.textContent = list.length ? `محمل (${list.length})` : 'جاهز';
            } catch(_){ }
        });
    }

    function _normalizeArabicDigits(s){
        try{
            const map = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
            return String(s||'').replace(/[٠-٩]/g, ch => map[ch] || ch);
        }catch(_){ return String(s||''); }
    }
    async function searchStocks() {
        const queryRaw = stockSearch.value || '';
        const query = _normalizeArabicDigits(queryRaw).trim();
        if (!query) { showAlert('الرجاء إدخال رمز أو اسم السهم', 'warning'); return; }
        const qNumeric = /^\d{3,6}$/.test(query) ? `${query}.SR` : '';
        searchBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> جاري البحث...';
        searchBtn.disabled = true;
        try {
            // Prefer cached full market list; fetch once if missing and key present
            try {
                let cached = null; try { cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null'); } catch(_){ }
                const hasList = cached && Array.isArray(cached.d) && cached.d.length;
                if (!hasList && getTokenFor('marketstack')) {
                    _allowOnce = true; try { await _fetchXsauTickersAuto(); } finally { _allowOnce = false; }
                }
            } catch(_){ }
            // Offline-first search with enriched indexes
            let results = [];
            const raw = (qNumeric || query).trim();
            const up = raw.toUpperCase();
            const ql = raw.toLowerCase();
            const cands = new Set();
            // 1) Arabic name index: exact, prefix, contains
            try {
                const idx = _buildNameIndex();
                const allNames = Array.from(idx.keys());
                const addSyms = (arr) => arr.forEach(k => idx.get(k)?.forEach(s => cands.add(s)));
                const exact = allNames.filter(k => k === ql);
                const prefix = allNames.filter(k => !exact.includes(k) && k.startsWith(ql));
                const contains = allNames.filter(k => !exact.includes(k) && !prefix.includes(k) && k.includes(ql));
                addSyms(exact);
                addSyms(prefix);
                addSyms(contains);
            } catch(_){ }
            // 2) Symbol heuristics
            if (up) {
                cands.add(up);
                if (/^\d{3,6}$/.test(up)) cands.add(`${up}.SR`);
                if (!up.includes(':')) cands.add(`XSAU:${up.replace(/\.SR$/, '')}`);
            }
            // 2b) Cached market list direct filter by symbol/name
            try {
                const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
                const list = cached && Array.isArray(cached.d) ? cached.d : [];
                list.forEach(it => {
                    const nm = String(it.name||'').toLowerCase();
                    const sy = String(it.symbol||'').toUpperCase();
                    if (nm.includes(ql) || sy.includes(up)) cands.add(it.symbol.toUpperCase());
                });
            } catch(_){ }
            // 3) Build result objects with Arabic display name
            const arr = Array.from(cands).slice(0, 50);
            let cachedList = null; try { const c = JSON.parse(localStorage.getItem('market:xsau:list')||'null'); cachedList = c && Array.isArray(c.d) ? c.d : []; } catch(_){ cachedList = []; }
            results = arr.map(sym => {
                const it = cachedList.find(x => String(x.symbol||'').toUpperCase() === String(sym||'').toUpperCase());
                const fb = it ? (it.name || '') : raw;
                const name = resolveDisplayName(sym, fb || '') || String(sym||'');
                return { symbol: sym, name, sector: '' };
            });
            // 4) Fallback to small mock set if empty
            if (!results.length) {
                const mockStocks = [
                    { symbol: '1211.SR', name: 'شركة التصنيع الوطنية', sector: 'الكيماويات' },
                    { symbol: '2010.SR', name: 'سابك', sector: 'الكيماويات' },
                    { symbol: '4200.SR', name: 'الدوائية', sector: 'الرعاية الصحية' },
                    { symbol: '7010.SR', name: 'الاتصالات السعودية', sector: 'الاتصالات' },
                    { symbol: '1120.SR', name: 'الراجحي', sector: 'الخدمات المالية' }
                ];
                results = mockStocks.filter(stock => stock.symbol.toLowerCase().includes(ql) || stock.name.toLowerCase().includes(ql));
                if (!results.length) results = mockStocks.slice(0, 5);
            }
            displaySearchResults(results);
        } catch (e) {
            console.error(e);
            showAlert('حدث خطأ أثناء البحث عن الأسهم', 'danger');
        } finally {
            searchBtn.innerHTML = 'بحث';
            searchBtn.disabled = false;
        }
    }

    // Render search results with buttons to add/remove and immediate display
    function displaySearchResults(stocks) {
        searchResults.innerHTML = '';
        if (!stocks || !stocks.length) {
            searchResults.innerHTML = '<div class="list-group-item">لا توجد نتائج</div>';
            return;
        }
        stocks.forEach(stock => {
            const dispName = resolveDisplayName(stock.symbol, stock.name || stock.symbol);
            const isInWatch = watchlist.some(s => s.symbol === stock.symbol);
            const row = document.createElement('div');
            row.className = 'list-group-item d-flex justify-content-between align-items-center';
            const info = document.createElement('div');
            info.innerHTML = `<h6 class="mb-1">${dispName}</h6><small class="text-muted">${stock.symbol}${stock.sector ? ' • ' + stock.sector : ''}</small>`;
            const btn = document.createElement('button');
            btn.className = `btn btn-sm ${isInWatch ? 'btn-outline-secondary' : 'btn-primary'}`;
            btn.textContent = isInWatch ? 'مضاف' : 'إضافة';
            btn.addEventListener('click', () => {
                if (watchlist.some(s => s.symbol === stock.symbol)) {
                    // remove
                    watchlist = watchlist.filter(s => s.symbol !== stock.symbol);
                    localStorage.setItem('watchlist', JSON.stringify(watchlist));
                    updateWatchlistDisplay();
                    btn.className = 'btn btn-sm btn-primary';
                    btn.textContent = 'إضافة';
                } else {
                    // add only; user will click from watchlist to load
                    watchlist.push({ symbol: stock.symbol, name: dispName });
                    localStorage.setItem('watchlist', JSON.stringify(watchlist));
                    updateWatchlistDisplay();
                    btn.className = 'btn btn-sm btn-outline-secondary';
                    btn.textContent = 'مضاف';
                    // Clear search results after choosing a stock
                    try { searchResults.innerHTML = ''; stockSearch.value=''; } catch(_){ }
                }
            });
            // Clicking the info area loads the stock immediately and hides the list
            info.style.cursor = 'pointer';
            info.addEventListener('click', () => {
                try { loadStockData({ symbol: stock.symbol, name: dispName }); } catch(_){ }
                try { searchResults.innerHTML = ''; stockSearch.value=''; } catch(_){ }
            });
            row.appendChild(info);
            row.appendChild(btn);
            searchResults.appendChild(row);
        });
    }

    // Update Technical tab date info from cached history on tab activation
    function updateTechnicalDateInfoFromCache(){
        try {
            if (!technicalDateInfo) return;
            if (!currentStock) { technicalDateInfo.textContent = ''; return; }
            const sDate = startDateInput.value || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            const eDate = endDateInput.value || new Date().toISOString().split('T')[0];
            const key = `hist:${currentStock.symbol}|${sDate}|${eDate}`;
            const stored = JSON.parse(localStorage.getItem(key) || 'null');
            if (stored && Array.isArray(stored.d) && stored.d.length) {
                const series = [...stored.d].sort((a,b)=> new Date(a.date)-new Date(b.date));
                const start = new Date(series[0].date);
                const end = new Date(series[series.length-1].date);
                const days = Math.max(1, Math.round((end - start) / (1000*60*60*24)) + 1);
                const sTxt = start.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
                const eTxt = end.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
                technicalDateInfo.textContent = `المدى: من ${sTxt} إلى ${eTxt} — ${days} يوم`;
            } else {
                technicalDateInfo.textContent = '';
            }
        } catch(_){ }
    }
    if (technicalTabBtn){
        technicalTabBtn.addEventListener('shown.bs.tab', updateTechnicalDateInfoFromCache);
    }

    // Helpers to compute and render technical indicators
    function computeTechnicalsFromRows(rows){
        if (!rows || !rows.length) return false;
        const series = [...rows].sort((a,b)=> new Date(a.date)-new Date(b.date));
        const closes = series.map(r => Number(r.close));
        const highs = series.map(r=> Number(r.high));
        const lows  = series.map(r=> Number(r.low));
        const vols  = series.map(r=> Number(r.volume||0));
        const ma = (arr, n) => arr.map((_,i)=> i+1>=n ? (arr.slice(i+1-n, i+1).reduce((s,v)=>s+Number(v),0)/n) : null);
        const ma50 = ma(closes, 50);
        const ma200 = ma(closes, 200);
        const rsi = (arr, period=14) => {
            let gains=0, losses=0; const rsis = Array(arr.length).fill(null);
            for (let i=1;i<arr.length;i++){
                const ch = arr[i]-arr[i-1];
                if (i<=period){ if (ch>0) gains+=ch; else losses-=ch; if (i===period){ let avgG=gains/period, avgL=losses/period; const rs = avgL===0? 100 : 100 - 100/(1+avgG/avgL); rsis[i]=rs; } }
                else {
                    const win = arr.slice(i-period, i+1);
                    let g=0,l=0; for (let k=1;k<win.length;k++){ const d=win[k]-win[k-1]; if (d>0) g+=d; else l-=d; }
                    const avgG = g/period, avgL = l/period; rsis[i] = avgL===0? 100 : 100 - 100/(1+avgG/avgL);
                }
            }
            return rsis;
        };
        const adx = (period=14) => {
            const len = closes.length; const dxArr = Array(len).fill(null);
            let prevTR=0, prevPlusDM=0, prevMinusDM=0;
            for (let i=1;i<len;i++){
                const upMove = highs[i]-highs[i-1];
                const downMove = lows[i-1]-lows[i];
                const plusDM = (upMove>downMove && upMove>0) ? upMove : 0;
                const minusDM = (downMove>upMove && downMove>0) ? downMove : 0;
                const tr = Math.max(highs[i]-lows[i], Math.abs(highs[i]-closes[i-1]), Math.abs(lows[i]-closes[i-1]));
                if (i<period){ prevTR+=tr; prevPlusDM+=plusDM; prevMinusDM+=minusDM; if (i===period-1){ const pdi=(prevPlusDM/prevTR)*100, mdi=(prevMinusDM/prevTR)*100; const dx=(Math.abs(pdi-mdi)/(pdi+mdi))*100; dxArr[i]=dx; } }
                else { prevTR = prevTR - (prevTR/period) + tr; prevPlusDM = prevPlusDM - (prevPlusDM/period) + plusDM; prevMinusDM = prevMinusDM - (prevMinusDM/period) + minusDM; const pdi=(prevPlusDM/prevTR)*100, mdi=(prevMinusDM/prevTR)*100; const dx=(Math.abs(pdi-mdi)/(pdi+mdi))*100; dxArr[i]=dx; }
            }
            const adxSeries = ma(dxArr.map(v=> v==null?0:v), period).map(v=> v==null? null : Number(v.toFixed(2)));
            return adxSeries;
        };
        const rsiSeries = rsi(closes, 14);
        const adxSeries = adx(14);
        const lastIdx = closes.length-1;
        if (ma50[lastIdx] != null) ma50El.textContent = Number(ma50[lastIdx]).toFixed(2);
        if (ma200[lastIdx] != null) ma200El.textContent = Number(ma200[lastIdx]).toFixed(2);
        if (rsiSeries[lastIdx] != null) rsiEl.textContent = Number(rsiSeries[lastIdx]).toFixed(2);
        if (adxSeries[lastIdx] != null) adxEl.textContent = Number(adxSeries[lastIdx]).toFixed(2);
        // Date range and day count for Technical tab
        try {
            if (technicalDateInfo && series.length) {
                const start = new Date(series[0].date);
                const end = new Date(series[series.length-1].date);
                const days = Math.max(1, Math.round((end - start) / (1000*60*60*24)) + 1);
                const sTxt = start.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
                const eTxt = end.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
                technicalDateInfo.textContent = `المدى: من ${sTxt} إلى ${eTxt} — ${days} يوم`;
            }
        } catch(_){ }
        // Trend banner
        try {
            const banner = document.getElementById('trendBanner');
            if (banner) {
                const lastIdx = closes.length-1;
                let trend = 'neutral';
                if (ma50[lastIdx]!=null && ma200[lastIdx]!=null) trend = ma50[lastIdx] > ma200[lastIdx] ? 'up' : 'down';
                if (rsiSeries[lastIdx]!=null){ if (rsiSeries[lastIdx] > 70) trend='down'; else if (rsiSeries[lastIdx] < 30) trend='up'; }
                banner.className = `trend-banner ${trend} mb-3`;
                const textEl = banner.querySelector('.text');
                const hintEl = banner.querySelector('.hint');
                if (textEl) textEl.textContent = trend==='up' ? 'صاعد' : trend==='down' ? 'هابط' : 'محايد';
                if (hintEl) hintEl.textContent = trend==='up' ? 'السعر فوق المتوسطات المتحركة' : trend==='down' ? 'السعر تحت المتوسطات المتحركة' : 'لا اتجاه واضح';
            }
        } catch(_){ }
        // Volume trend: compare average of early vs late halves
        try {
            const mid = Math.floor(vols.length/2) || 1;
            const avgEarly = vols.slice(0, mid).reduce((s,v)=>s+v,0) / Math.max(1, (mid));
            const avgLate  = vols.slice(mid).reduce((s,v)=>s+v,0) / Math.max(1, (vols.length - mid));
            const delta = avgLate - avgEarly;
            const pct = avgEarly ? (delta/avgEarly)*100 : 0;
            const trendText = delta>0 ? `تزايد (${pct.toFixed(1)}%)` : (delta<0 ? `تراجع (${pct.toFixed(1)}%)` : 'مستقر');
            const volTrendEl = document.getElementById('volTrend');
            if (volTrendEl) volTrendEl.textContent = trendText;
            // Simple sentiment view combining RSI/ADX and price slope
            let sentiment = 'محايد';
            if (rsiSeries[lastIdx] != null && adxSeries[lastIdx] != null) {
                const slope = closes[lastIdx] - closes[Math.max(0, lastIdx-5)];
                const strongTrend = adxSeries[lastIdx] >= 20;
                if (rsiSeries[lastIdx] > 60 && slope>0 && strongTrend) sentiment = 'إيجابي للصعود';
                else if (rsiSeries[lastIdx] < 40 && slope<0 && strongTrend) sentiment = 'سلبي للهبوط';
                else if (slope>0) sentiment = 'ميل إيجابي طفيف';
                else if (slope<0) sentiment = 'ميل سلبي طفيف';
            }
            const sentimentEl = document.getElementById('sentiment');
            if (sentimentEl) sentimentEl.textContent = sentiment;
        } catch(_){ }
        try {
            const ctxEl = document.getElementById('technicalChart');
            if (ctxEl) {
                if (technicalChart) { try { technicalChart.destroy(); } catch(_){ } technicalChart = null; }
                const labels = series.map(r=> r.date);
                const dsPrice = { label:'الإغلاق', data: closes, borderColor: '#0d6efd', backgroundColor: 'rgba(13,110,253,0.15)', tension: 0.2, pointRadius: 0, yAxisID: 'y' };
                const dsMa50  = { label:'MA50', data: ma50.map(v=> v==null? null : Number(v.toFixed(2))), borderColor: '#fd7e14', borderWidth: 2, tension: 0.2, pointRadius: 0, spanGaps: true, yAxisID: 'y' };
                const dsMa200 = { label:'MA200', data: ma200.map(v=> v==null? null : Number(v.toFixed(2))), borderColor: '#6f42c1', borderWidth: 2, tension: 0.2, pointRadius: 0, spanGaps: true, yAxisID: 'y' };
                const dsRsi   = { label:'RSI', data: rsiSeries.map(v=> v==null? null : Number(v.toFixed(2))), borderColor: '#20c997', borderWidth: 1.5, tension: 0.2, pointRadius: 0, spanGaps: true, yAxisID: 'y2' };
                const dsAdx   = { label:'ADX', data: adxSeries.map(v=> v==null? null : Number(v.toFixed(2))), borderColor: '#adb5bd', borderWidth: 1.5, borderDash: [6,4], tension: 0.2, pointRadius: 0, spanGaps: true, yAxisID: 'y2' };
                technicalChart = new Chart(ctxEl.getContext('2d'), {
                    type: 'line',
                    data: { labels, datasets: [dsPrice, dsMa50, dsMa200, dsRsi, dsAdx] },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: { legend: { position: 'bottom' } },
                        scales: {
                            y: { type:'linear', position:'left', ticks:{ color:'#ddd' }, grid:{ color:'rgba(255,255,255,0.08)' } },
                            y2:{ type:'linear', position:'right', ticks:{ color:'#bbb' }, grid:{ drawOnChartArea:false } }
                        }
                    }
                });
            }
        } catch(_){ }
        return true;
    }

    // Compute technical indicators on demand
    if (computeTechnicalsBtn){
        computeTechnicalsBtn.addEventListener('click', async () => {
            try{
                if (!currentStock) { showAlert('اختر سهمًا أولاً', 'warning'); return; }
                const sDate = startDateInput.value || new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                const eDate = endDateInput.value || new Date().toISOString().split('T')[0];
                let rows = null;
                try { const key = `hist:${currentStock.symbol}|${sDate}|${eDate}`; const stored = JSON.parse(localStorage.getItem(key) || 'null'); if (stored && Array.isArray(stored.d) && stored.d.length) rows = stored.d; } catch(_){ }
                if (!rows) { _allowOnce = true; try { await loadHistoricalData(); } finally { _allowOnce = false; } try { const key=`hist:${currentStock.symbol}|${sDate}|${eDate}`; const stored=JSON.parse(localStorage.getItem(key)||'null'); if (stored && Array.isArray(stored.d) && stored.d.length) rows = stored.d; } catch(_){ } }
                if (!rows || !rows.length) { showAlert('لا توجد بيانات تاريخية كافية لحساب المؤشرات', 'warning'); return; }
                computeTechnicalsFromRows(rows);
                showAlert('تم تحديث المؤشرات الفنية', 'success');
            } catch(e){ console.error(e); showAlert('تعذر حساب المؤشرات الفنية', 'danger'); }
        });
    }

    // Render watchlist without auto price fetching (to save quota). Load on click.
    function updateWatchlistDisplay() {
        watchlistContainer.innerHTML = '';
        watchlistCount.textContent = watchlist.length;
        if (!watchlist.length) {
            watchlistContainer.innerHTML = '<div class="text-center text-muted py-3">لا توجد أسهم في قائمة المتابعة</div>';
            return;
        }
        let _dragSymbol = '';
        watchlist.forEach((s) => {
            const dispName = resolveDisplayName(s.symbol, s.name || s.symbol);
            const el = document.createElement('div');
            el.className = `list-group-item watchlist-item text-white d-flex justify-content-between align-items-center ${currentStock && currentStock.symbol === s.symbol ? 'active' : ''}`;
            el.setAttribute('draggable','true');
            el.dataset.symbol = s.symbol;
            const left = document.createElement('div');
            left.className = 'd-flex align-items-center gap-2';
            left.innerHTML = `
                <span class="stock-name">${dispName}</span>
                <span class="text-muted"> • </span>
                <span class="stock-symbol text-white">${s.symbol}</span>`;
            const right = document.createElement('div');
            right.className = 'd-flex align-items-center gap-2';
            right.innerHTML = `
                <span class="stock-price" data-symbol="${s.symbol}">--</span>
                <span class="stock-change ms-2" data-symbol="${s.symbol}"></span>
                <button type="button" class="btn btn-sm btn-outline-danger" title="حذف"><i class="bi bi-trash"></i></button>`;
            // Populate from cache if available
            try{
                const cached = JSON.parse(localStorage.getItem(`lastQuote:${s.symbol}`)||'null');
                if (cached && cached.d){
                    const q = cached.d;
                    const priceEl = document.createElement('span');
                    const priceSpan = right.querySelector(`.stock-price[data-symbol="${s.symbol}"]`);
                    const changeSpan = right.querySelector(`.stock-change[data-symbol="${s.symbol}"]`);
                    if (priceSpan) priceSpan.textContent = (q.price ?? 0).toFixed ? q.price.toFixed(2) : Number(q.price||0).toFixed(2);
                    const ch = Number(q.change||0);
                    const cp = Number(q.changePercent||0);
                    const cls = ch>=0 ? 'text-success' : 'text-danger';
                    if (changeSpan){ changeSpan.className = `stock-change ms-2 ${cls}`; changeSpan.textContent = `${ch>=0?'+':''}${ch.toFixed(2)} (${cp.toFixed(2)}%)`; }
                }
            } catch(_){ }
            const delBtn = right.querySelector('button');
            delBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                try {
                    const disp = resolveDisplayName(s.symbol, s.name||s.symbol);
                    if (deleteConfirmNameEl) deleteConfirmNameEl.textContent = disp;
                    if (deleteConfirmSymbolEl) deleteConfirmSymbolEl.textContent = s.symbol;
                    _pendingDeleteSymbol = s.symbol;
                    if (deleteConfirmModalEl && window.bootstrap && bootstrap.Modal){
                        const m = bootstrap.Modal.getOrCreateInstance(deleteConfirmModalEl);
                        m.show();
                    } else {
                        if (confirm(`حذف ${disp} (${s.symbol}) من قائمة المتابعة؟`)){
                            watchlist = watchlist.filter(w => w.symbol !== s.symbol);
                            localStorage.setItem('watchlist', JSON.stringify(watchlist));
                            updateWatchlistDisplay();
                            if (currentStock && currentStock.symbol === s.symbol) { clearStockDisplay(); }
                        }
                    }
                } catch(_){ }
            });
            el.appendChild(left);
            el.appendChild(right);
            el.addEventListener('click', () => loadStockData(s));

            // Drag & drop handlers
            el.addEventListener('dragstart', (e)=>{ _dragSymbol = s.symbol; try{ e.dataTransfer.setData('text/plain', s.symbol); }catch(_){ } el.classList.add('dragging'); });
            el.addEventListener('dragend', ()=>{ _dragSymbol=''; el.classList.remove('dragging'); });
            el.addEventListener('dragover', (e)=>{ e.preventDefault(); el.classList.add('drag-over'); });
            el.addEventListener('dragleave', ()=>{ el.classList.remove('drag-over'); });
            el.addEventListener('drop', (e)=>{
                e.preventDefault(); el.classList.remove('drag-over'); el.classList.remove('dragging');
                let from = _dragSymbol; try{ if (!from) from = e.dataTransfer.getData('text/plain'); }catch(_){ }
                const to = s.symbol;
                if (!from || !to || from===to) return;
                const fromIdx = watchlist.findIndex(w=> String(w.symbol).toUpperCase() === String(from).toUpperCase());
                const toIdx = watchlist.findIndex(w=> w.symbol === to);
                if (fromIdx<0 || toIdx<0) return;
                const [item] = watchlist.splice(fromIdx,1);
                watchlist.splice(toIdx,0,item);
                try { localStorage.setItem('watchlist', JSON.stringify(watchlist)); } catch(_){ }
                updateWatchlistDisplay();
            });
            watchlistContainer.appendChild(el);
        });
    }

    async function refreshWatchlistQuotesBatch(){
        try{
            if (!isRealApiEnabled() || !_networkAllowed()) return;
            if (!Array.isArray(watchlist) || !watchlist.length) return;
            // Build set of symbols
            const symbols = Array.from(new Set(watchlist.map(w => w.symbol).filter(Boolean)));
            const updateDom = (sym, q) => {
                try{
                    const priceEl = document.querySelector(`.stock-price[data-symbol="${sym}"]`);
                    const changeElSpan = document.querySelector(`.stock-change[data-symbol="${sym}"]`);
                    if (!priceEl || !changeElSpan) return;
                    priceEl.textContent = (q.price ?? 0).toFixed ? q.price.toFixed(2) : Number(q.price||0).toFixed(2);
                    const ch = Number(q.change||0);
                    const cp = Number(q.changePercent||0);
                    const cls = ch>=0 ? 'text-success' : 'text-danger';
                    changeElSpan.className = `stock-change ms-2 ${cls}`;
                    changeElSpan.textContent = `${ch>=0?'+':''}${ch.toFixed(2)} (${cp.toFixed(2)}%)`;
                }catch(_){ }
            };
            // Provider: prefer Marketstack for batching
            let prov = providerPref;
            if (prov === 'auto') prov = getTokenFor('marketstack') ? 'marketstack' : 'finnhub';
            if (prov === 'marketstack' && getTokenFor('marketstack')){
                const token = getTokenFor('marketstack');
                const chunks = [];
                for (let i=0;i<symbols.length;i+=100) chunks.push(symbols.slice(i,i+100));
                for (const chunk of chunks){
                    const url = `https://api.marketstack.com/v1/eod/latest?access_key=${encodeURIComponent(token)}&symbols=${encodeURIComponent(chunk.join(','))}`;
                    const res = await _dedup(`wl:ms:${chunk[0]}:${chunk.length}`, () => _throttledFetch(url, {}, 'marketstack-watchlist', 800).then(r => r.ok ? r : fetchMarketstack(url)));
                    if (!res.ok) continue;
                    const js = await res.json();
                    const arr = Array.isArray(js?.data) ? js.data : [];
                    arr.forEach(item => {
                        const sym = String(item.symbol||item['symbol']||'').toUpperCase();
                        const price = Number(item.close ?? item.last ?? 0);
                        const open  = Number(item.open ?? price);
                        const high  = Number(item.high ?? price);
                        const low   = Number(item.low ?? price);
                        const change = price - open;
                        const changePercent = open ? (change/open)*100 : 0;
                        const q = { price, change, changePercent, high, low };
                        updateDom(sym, q);
                        try{ localStorage.setItem(`lastQuote:${sym}`, JSON.stringify({ d: q, t: Date.now(), real: true })); } catch(_){ }
                    });
                }
            } else {
                // Fallback: per-symbol via existing fetchLiveQuote
                for (const sym of symbols){
                    try{
                        const q = await fetchLiveQuote(sym);
                        updateDom(sym, q);
                        try{ localStorage.setItem(`lastQuote:${sym}`, JSON.stringify({ d: q, t: Date.now(), real: true })); } catch(_){ }
                    }catch(_){ }
                }
            }
        }catch(e){ console.error(e); }
    }

    async function loadStockData(stock) {
        if (!stock) return;
        currentStock = stock;
        const dispName = resolveDisplayName(stock.symbol, stock.name || stock.symbol);
        currentStockName.textContent = `${dispName} (${stock.symbol})`;
        if (technicalStockName) technicalStockName.textContent = `— ${dispName} (${stock.symbol})`;
        if (financialStockName) financialStockName.textContent = `— ${dispName} (${stock.symbol})`;
        if (historyStockName) historyStockName.textContent = `— ${dispName} (${stock.symbol})`;
        // Reset AI analysis view immediately on stock switch
        try { if (aiAnalysisOutput) aiAnalysisOutput.textContent=''; const errEl=document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent=''; _renderAIReco(null); } catch(_){ }
        // Re-render watchlist to keep the selected item highlighted until another is chosen
        try { if (typeof updateWatchlistDisplay === 'function') updateWatchlistDisplay(); } catch(_){ }
        _refreshAiSavedList();
        // enable tabs if any are disabled
        document.querySelectorAll('.nav-link').forEach(tab => tab.classList.remove('disabled'));
        try {
            // minimal data; avoid extra requests when quota tight
            let data;
            let priceIsReal = null;
            // 1) Prefer persisted lastQuote without any network
            try {
                const stored = JSON.parse(localStorage.getItem(`lastQuote:${stock.symbol}`) || 'null');
                if (stored && stored.d) {
                    data = stored.d;
                    priceIsReal = !!stored.real;
                    // If market is closed, prefer EOD and today's asOf; else refresh
                    try {
                        const todayR = _riyadhTodayStr();
                        const needEod = _isRiyadhMarketClosedNow();
                        const isEod = !!data.isEOD;
                        const asOf = String(data.asOf || '').slice(0,10);
                        const stale = (needEod && (!isEod || asOf !== todayR));
                        if (stale) {
                            const fresh = await fetchLiveQuote(stock.symbol);
                            if (fresh && typeof fresh.price !== 'undefined') {
                                data = fresh;
                                priceIsReal = true;
                                try{ localStorage.setItem(`lastQuote:${stock.symbol}`, JSON.stringify({ d: data, t: Date.now(), real: true })); }catch(_){ }
                            }
                        }
                    } catch(_){ }
                }
            } catch(_){ }

            // 2) If explicitly allowed (manual refresh/auto), fetch live
            if (!data && isRealApiEnabled() && _networkAllowed()) {
                try {
                    const q = await fetchLiveQuote(stock.symbol);
                    data = {
                        price: (q.price ?? 0).toFixed ? q.price.toFixed(2) : Number(q.price || 0).toFixed(2),
                        change: Number(q.change || 0).toFixed(2),
                        changePercent: Number(q.changePercent || 0).toFixed(2),
                        high: Number(q.high || q.price || 0).toFixed(2),
                        low: Number(q.low || q.price || 0).toFixed(2),
                        volume: 0
                    };
                    priceIsReal = true;
                    try { localStorage.setItem(`lastQuote:${stock.symbol}`, JSON.stringify({ d: data, t: Date.now(), real: true })); } catch(_){ }
                } catch (e) { /* keep data undefined to avoid mock when network is blocked */ }
            }

            // 3) If still no data, inform user to refresh manually
            if (!data) {
                currentPriceEl.textContent = '-';
                changeEl.textContent = '-';
                changePercentEl.textContent = '-';
                highPriceEl.textContent = '-';
                lowPriceEl.textContent = '-';
                volumeEl.textContent = '-';
                _setDataStatus(pricesDataStatus, null);
                showAlert('لا توجد بيانات محفوظة لهذا السهم. اضغط زر "تحديث" لجلب أحدث البيانات.', 'info');
                return;
            }
            updateStockDisplay(data);
            _setDataStatus(pricesDataStatus, priceIsReal === true ? true : false);

            // Financials: mock placeholders until real API available
            try {
                const sym = stock.symbol || '';
                // deterministic mock based on symbol
                const base = sym.split('').reduce((a,c)=>a + c.charCodeAt(0), 0);
                const rnd = (f)=> ((Math.sin(base + f)*10000)%1 + 1); // 1..2 range
                const eps = (rnd(1)*2).toFixed(2);
                const book = (rnd(2)*20).toFixed(2);
                const pe = (rnd(3)*12 + 5).toFixed(2);
                const roe = (rnd(4)*10 + 5).toFixed(2) + '%';
                const net = Math.round(rnd(5)*1_000_000_00).toLocaleString();
                const assets = Math.round(rnd(6)*10_000_000_00).toLocaleString();
                if (epsEl) epsEl.textContent = eps;
                if (bookValueEl) bookValueEl.textContent = book;
                if (peEl) peEl.textContent = pe;
                if (roeEl) roeEl.textContent = roe;
                if (netIncomeEl) netIncomeEl.textContent = net;
                if (totalAssetsEl) totalAssetsEl.textContent = assets;
                _setDataStatus(financialDataStatus, false);
            } catch(_){ }
            // Also attempt to render historical data and technicals from cache only (no network)
            try {
                const sDate = startDateInput.value || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                const eDate = endDateInput.value || new Date().toISOString().split('T')[0];
                const histKeyLS = `hist:${stock.symbol}|${sDate}|${eDate}`;
                const stored = JSON.parse(localStorage.getItem(histKeyLS) || 'null');
                if (stored && Array.isArray(stored.d) && stored.d.length) {
                    displayHistoricalData(stored.d);
                    try { renderHistoryCharts(stored.d); } catch(_){ }
                    // compute technicals from cached rows
                    computeTechnicalsFromRows(stored.d);
                    _setDataStatus(historyDataStatus, !!stored.real);
                    _setDataStatus(technicalDataStatus, !!stored.real);
                    // load persisted AI analysis for this range
                    try { const aiSaved = _loadAIAnalysis(stock.symbol, sDate, eDate); if (aiSaved && aiAnalysisOutput){ const ts = new Date(aiSaved.t).toLocaleString('ar-SA-u-ca-gregory'); aiAnalysisOutput.textContent = `${aiSaved.text}${aiSaved.provider? `\n\n【${aiSaved.provider}】` : ''}`; const errEl = document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent = `آخر تحليل محفوظ: ${ts}`; _renderAIReco(aiSaved.reco||null); } } catch(_){ }
                } else {
                    if (historyTableBody) historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">لا توجد بيانات تاريخية محفوظة لهذه الفترة. اضغط "تحميل البيانات" أو "تحديث المؤشرات" لجلبها يدويًا.</td></tr>';
                    _setDataStatus(historyDataStatus, null);
                    _setDataStatus(technicalDataStatus, null);
                    try { if (aiAnalysisOutput) aiAnalysisOutput.textContent=''; const errEl=document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent=''; _renderAIReco(null); } catch(_){ }
                }
            } catch(_) {}
        } catch (e) {
            console.error('loadStockData error', e);
            showAlert('تعذر تحميل بيانات السهم', 'danger');
        }
    }

    function updateStockDisplay(data) {
        currentPriceEl.textContent = data.price;
        const ch = Number(data.change);
        const cp = Number(data.changePercent);
        if (ch >= 0) {
            changeEl.className = 'text-success';
            changeEl.textContent = `+${ch.toFixed(2)}`;
            changePercentEl.className = 'text-success';
            changePercentEl.textContent = `+${cp.toFixed(2)}%`;
        } else {
            changeEl.className = 'text-danger';
            changeEl.textContent = `${ch.toFixed(2)}`;
            changePercentEl.className = 'text-danger';
            changePercentEl.textContent = `${cp.toFixed(2)}%`;
        }
        highPriceEl.textContent = data.high;
        lowPriceEl.textContent = data.low;
        volumeEl.textContent = Number(data.volume || 0).toLocaleString();
        try {
            if (currentStock) {
                const dispName = resolveDisplayName(currentStock.symbol, currentStock.name || currentStock.symbol);
                if (technicalStockName) technicalStockName.textContent = `— ${dispName} (${currentStock.symbol}) — ${data.price}`;
            }
        } catch(_){ }
        try {
            if (currentStock && currentStock.symbol) {
                localStorage.setItem('lastViewedStock', JSON.stringify(currentStock));
                // Preserve existing real/mock flag if present
                let realFlag = undefined;
                try { const prev = JSON.parse(localStorage.getItem(`lastQuote:${currentStock.symbol}`) || 'null'); if (prev && typeof prev.real !== 'undefined') realFlag = !!prev.real; } catch(_){ }
                const payload = { d: data, t: Date.now() };
                try { if (typeof data.asOf !== 'undefined') payload.d.asOf = data.asOf; if (typeof data.isEOD !== 'undefined') payload.d.isEOD = data.isEOD; } catch(_){ }
                if (typeof realFlag !== 'undefined') payload.real = realFlag;
                localStorage.setItem(`lastQuote:${currentStock.symbol}`, JSON.stringify(payload));
            }
        } catch(_){ }
    }

    // Manual and optional auto refresh logic
    let _autoRefreshTimer = null;
    function _clearQuoteCacheFor(symbol){
        try{
            _quoteCache.delete(`fh:${symbol}`);
            _quoteCache.delete(`ms:${symbol}`);
            localStorage.removeItem(`lastQuote:${symbol}`);
        }catch(_){ }
    }
    async function refreshCurrentQuote(opts){
        try{
            if (!currentStock) return;
            const force = !!(opts && opts.force);
            if (force) _clearQuoteCacheFor(currentStock.symbol);
            _allowOnce = true;
            try { await loadStockData(currentStock); } finally { _allowOnce = false; }
        }catch(e){ console.error(e); }
    }
    function _startAutoRefresh(){
        _stopAutoRefresh();
        const intervalMs = _getAutoRefreshInterval();
        if (!intervalMs) { _stopAutoRefresh(); return; }
        // immediate fetch once
        try { refreshCurrentQuote({ force: true }); } catch(_){ }
        try { refreshWatchlistQuotesBatch(); } catch(_){ }
        _autoRefreshTimer = setInterval(() => { refreshCurrentQuote({ force: true }); refreshWatchlistQuotesBatch(); }, intervalMs);
        try { if (autoRefreshStatus) { autoRefreshStatus.textContent = 'يعمل'; autoRefreshStatus.classList.remove('text-muted'); autoRefreshStatus.classList.add('text-success'); } } catch(_){ }
    }
    function _stopAutoRefresh(){ if (_autoRefreshTimer){ clearInterval(_autoRefreshTimer); _autoRefreshTimer = null; } try { if (autoRefreshStatus) { autoRefreshStatus.textContent = 'متوقف'; autoRefreshStatus.classList.remove('text-success'); autoRefreshStatus.classList.add('text-muted'); } } catch(_){ } }

    if (refreshBtn){
        refreshBtn.addEventListener('click', async () => { await refreshCurrentQuote({ force: true }); await refreshWatchlistQuotesBatch(); });
    }
    function _getAutoRefreshInterval(){
        try {
            const v = localStorage.getItem('autoRefreshIntervalMs');
            const n = Number(v);
            if (!isNaN(n) && n>0) return n;
        } catch(_){ }
        // default 60000
        return 60000;
    }
    if (autoRefreshSelect){
        try {
            const saved = localStorage.getItem('autoRefreshIntervalMs') || '0';
            autoRefreshSelect.value = saved;
            if (Number(saved)>0) { _startAutoRefresh(); try { refreshCurrentQuote({ force: true }); refreshWatchlistQuotesBatch(); } catch(_){ } }
            else { _stopAutoRefresh(); }
        } catch(_){ }
        autoRefreshSelect.addEventListener('change', (e) => {
            const val = Number(e.target.value||'0');
            try { localStorage.setItem('autoRefreshIntervalMs', String(val)); } catch(_){ }
            if (val>0) { _startAutoRefresh(); try { refreshCurrentQuote({ force: true }); refreshWatchlistQuotesBatch(); } catch(_){ } }
            else { _stopAutoRefresh(); }
        });
    }
    // Legacy toggle support: start/stop auto refresh immediately
    if (autoRefreshToggle){
        autoRefreshToggle.addEventListener('change', (e) => {
            const on = !!e.target.checked;
            try { localStorage.setItem('autoRefreshIntervalMs', on ? String(_getAutoRefreshInterval()) : '0'); } catch(_){ }
            if (on) { _startAutoRefresh(); try { refreshCurrentQuote({ force: true }); refreshWatchlistQuotesBatch(); } catch(_){ } }
            else { _stopAutoRefresh(); }
        });
    }

    // ========================= All Stocks Tab (scoped) =========================
    let _allStocksAutoTimer = null;
    function _stopAllStocksAuto(){
        if (_allStocksAutoTimer){ clearInterval(_allStocksAutoTimer); _allStocksAutoTimer = null; }
        try { if (allStocksAutoRefreshStatus){ allStocksAutoRefreshStatus.textContent='متوقف'; allStocksAutoRefreshStatus.classList.remove('text-success'); allStocksAutoRefreshStatus.classList.add('text-muted'); } } catch(_){ }
    }
    function _startAllStocksAuto(){
        _stopAllStocksAuto();
        try{
            const val = Number(allStocksAutoRefreshSelect?.value||'0');
            if (!val){ _stopAllStocksAuto(); return; }
            refreshAllStocks({ selectedOnly: false, force: true }).catch(()=>{});
            _allStocksAutoTimer = setInterval(() => { refreshAllStocks({ selectedOnly: false, force: true }).catch(()=>{}); }, val);
            if (allStocksAutoRefreshStatus){ allStocksAutoRefreshStatus.textContent='يعمل'; allStocksAutoRefreshStatus.classList.remove('text-muted'); allStocksAutoRefreshStatus.classList.add('text-success'); }
        }catch(_){ }
    }
    // Cache helpers for All Stocks merged rows
    function _saveAllStocksCache(rows){
        try{ localStorage.setItem('allstocks:last', JSON.stringify({ d: rows||[], t: Date.now() })); }catch(_){ }
    }
    function _loadAllStocksCache(){
        try{ const obj = JSON.parse(localStorage.getItem('allstocks:last')||'null'); if (obj && Array.isArray(obj.d)) return obj.d; }catch(_){ }
        return null;
    }
    function _allStocksSource(){
        try{
            // Prefer full market list if cached, else fall back to watchlist
            const cached = JSON.parse(localStorage.getItem('market:xsau:list')||'null');
            const list = cached && Array.isArray(cached.d) ? cached.d : [];
            if (list.length) return list.map(it => ({ symbol: _normalizeSaudiSymbol(it.symbol), name: resolveDisplayName(_normalizeSaudiSymbol(it.symbol), it.name||it.displayName||it.symbol) }));
        }catch(_){ }
        try{
            const wl = JSON.parse(localStorage.getItem('watchlist')||'[]')||[];
            return Array.isArray(wl) ? wl : [];
        }catch(_){ return []; }
    }
    function _symbolInWatchlist(sym){
        try{
            const wl = JSON.parse(localStorage.getItem('watchlist')||'[]')||[];
            return !!wl.find(s=> (s.symbol||'').toUpperCase()===(sym||'').toUpperCase());
        }catch(_){ return false; }
    }
    function _addToWatchlist(entry){
        try{
            const wl = JSON.parse(localStorage.getItem('watchlist')||'[]')||[];
            if (!wl.find(s=> (s.symbol||'').toUpperCase()===(entry.symbol||'').toUpperCase())){
                wl.push(entry);
                localStorage.setItem('watchlist', JSON.stringify(wl));
                // keep in-memory list in sync for immediate UI update
                try { watchlist = wl; } catch(_){ }
                updateWatchlistDisplay();
            }
        }catch(_){ }
    }
    function _removeFromWatchlist(sym){
        try{
            const wl = JSON.parse(localStorage.getItem('watchlist')||'[]')||[];
            const next = wl.filter(s=> (s.symbol||'').toUpperCase()!==(sym||'').toUpperCase());
            localStorage.setItem('watchlist', JSON.stringify(next));
            // keep in-memory list in sync for immediate UI update
            try { watchlist = next; } catch(_){ }
            updateWatchlistDisplay();
        }catch(_){ }
    }
    let _allStocksSortField = null; // 'status' | 'accum'
    let _allStocksSortDir = 1; // 1=asc, -1=desc

    function _rowHeuristics(sym, q){
        try{
            const chLive = Number(q.change||0);
            const cpLive = Number(q.changePercent||0);
            let status = chLive>=0 ? 'إيجابي' : 'سلبي';
            let accum = (cpLive>=0.3) ? 'نعم' : (cpLive<=-0.3 ? 'لا' : '—');

            // حاول استخدام البيانات التاريخية للفترة المختارة إن كانت متوفرة
            try{
                const todayStr = _riyadhTodayStr();
                const endVal = (endDateInput && endDateInput.value) || localStorage.getItem('lastDateEnd') || todayStr;
                const endD = _parseLocalDate(endVal);
                const startVal = (startDateInput && startDateInput.value) || localStorage.getItem('lastDateStart') || _toRiyadhYMD(new Date(endD.getTime() - 30*24*60*60*1000));
                const sDate = startVal;
                const eDate = endVal;
                const histKeyLS = `hist:${sym}|${sDate}|${eDate}`;
                const stored = JSON.parse(localStorage.getItem(histKeyLS)||'null');
                const rows = stored && Array.isArray(stored.d) ? stored.d : null;
                if (rows && rows.length>=5){
                    const sorted = [...rows].sort((a,b)=> _parseLocalDate(a.date)-_parseLocalDate(b.date));
                    const window = sorted.slice(-60); // آخر 60 يومًا كحد أقصى من المدة المختارة
                    const first = window[0];
                    const last = window[window.length-1];
                    const c0 = Number(first.close||0);
                    const c1 = Number(last.close||0);
                    const vLast = Number(last.volume||0);
                    const vols = window.map(r=>Number(r.volume||0)).filter(v=>v>0);
                    const avgVol = vols.length ? (vols.reduce((a,b)=>a+b,0)/vols.length) : 0;
                    const pricePct = c0>0 ? ((c1-c0)/c0)*100 : 0;
                    const volRatio = avgVol>0 ? (vLast/avgVol) : 1;

                    // إحصاء أيام الصعود/الهبوط وحجمها
                    let upDays = 0, downDays = 0, flatDays = 0;
                    let volUp = 0, volDown = 0;
                    for (let i=1;i<window.length;i++){
                        const prev = Number(window[i-1].close||0);
                        const cur = Number(window[i].close||0);
                        const dv = Number(window[i].volume||0);
                        if (cur>prev){ upDays++; volUp+=dv; }
                        else if (cur<prev){ downDays++; volDown+=dv; }
                        else { flatDays++; }
                    }
                    const totalDays = upDays+downDays+flatDays || 1;
                    const upRatio = upDays/totalDays;

                    // موقع إغلاق آخر يوم داخل نطاقه
                    const lastHigh = Number(last.high||0);
                    const lastLow = Number(last.low||0);
                    const lastClose = Number(last.close||0);
                    let rangePos = 0.5;
                    if (lastHigh>lastLow){
                        rangePos = (lastClose - lastLow) / (lastHigh - lastLow);
                    }

                    // الحالة من اتجاه السعر في الفترة
                    if (pricePct>1) status = 'إيجابي';
                    else if (pricePct<-1) status = 'سلبي';
                    else status = 'محايد';

                    // بناء نقاط تجميع متعددة الإشارات
                    let score = 0;
                    // اتجاه سعر صاعد لكن غير مفرط (0% إلى +20%)
                    if (pricePct>0 && pricePct<=20) score+=1;
                    else if (pricePct>20) score-=1; // ارتفاع حاد جدًا أقرب لتصريف
                    else if (pricePct<0) score-=1;

                    // حجم اليوم الأخير مقابل المتوسط
                    if (volRatio>=1.5 && volRatio<3) score+=1;
                    else if (volRatio>=3) score-=1; // ارتفاع حاد جدًا في الحجم قد يكون تصريفًا

                    // أغلب الأيام صاعدة
                    if (upRatio>=0.55) score+=1;
                    else if (upRatio<=0.4) score-=1;

                    // إغلاق في النصف العلوي من النطاق
                    if (rangePos>=0.6) score+=1;
                    else if (rangePos<=0.3) score-=1;

                    // مقارنة حجم أيام الصعود بالهبوط
                    if (volUp>volDown*1.2) score+=1;
                    else if (volDown>volUp*1.2) score-=1;

                    if (score>=2) accum = 'نعم';
                    else if (score<=-1) accum = 'لا';
                    else accum = '—';
                }
            }catch(_){ }

            return { status, accum };
        }catch(_){ return { status:'—', accum:'—' }; }
    }
    function renderAllStocksTable(list){
        if (!allStocksTbody) return;
        const q = (allStocksSearch?.value||'').trim().toLowerCase();
        const rows = (list||[]).filter(it=>{
            if (!q) return true;
            const name = resolveDisplayName(it.symbol, it.name||it.displayName||it.symbol||'');
            return name.toLowerCase().includes(q) || String(it.symbol||'').toLowerCase().includes(q);
        });
        allStocksTbody.innerHTML = '';
        try{ if (allStocksCount) allStocksCount.textContent = String((list||[]).length); }catch(_){ }
        // enrich rows with heuristics for sorting
        const enriched = rows.map(it => {
            const quot = it.quote||{};
            const h = _rowHeuristics(it.symbol, quot);
            return { ...it, _h: h };
        });

        // apply sorting if requested
        if (_allStocksSortField === 'status'){
            const order = ['إيجابي','محايد','سلبي','—'];
            enriched.sort((a,b)=>{
                const ia = order.indexOf(a._h.status);
                const ib = order.indexOf(b._h.status);
                const va = ia===-1 ? order.length : ia;
                const vb = ib===-1 ? order.length : ib;
                if (va===vb) return 0;
                return (va - vb) * _allStocksSortDir;
            });
        } else if (_allStocksSortField === 'accum'){
            const orderA = ['نعم','—','لا'];
            enriched.sort((a,b)=>{
                const ia = orderA.indexOf(a._h.accum);
                const ib = orderA.indexOf(b._h.accum);
                const va = ia===-1 ? orderA.length : ia;
                const vb = ib===-1 ? orderA.length : ib;
                if (va===vb) return 0;
                return (va - vb) * _allStocksSortDir;
            });
        }

        enriched.forEach(it => {
            const tr = document.createElement('tr');
            const name = resolveDisplayName(it.symbol, it.name||it.displayName||it.symbol||'');
            const quot = it.quote||{};
            const h = it._h || _rowHeuristics(it.symbol, quot);
            const watched = _symbolInWatchlist(it.symbol);
            const fmt = (v)=>{ const n=Number(v); return isNaN(n)? '-' : n.toFixed(2); };
            const fmtSign = (v)=>{ const n=Number(v); if (isNaN(n)) return '-'; const sign = n>0? '+' : ''; return sign + n.toFixed(2); };
            const fmtPct = (v)=>{ const n=Number(v); if (isNaN(n)) return '-'; const sign = n>0? '+' : ''; return sign + n.toFixed(2) + '%'; };
            const statusIcon = (st=>{
                if (st==='إيجابي') return '<span class="text-success" title="إيجابي"><i class="bi bi-arrow-up-circle-fill"></i></span>';
                if (st==='سلبي') return '<span class="text-danger" title="سلبي"><i class="bi bi-arrow-down-circle-fill"></i></span>';
                return '<span class="text-muted" title="محايد"><i class="bi bi-dash-circle"></i></span>';
            })(h.status);
            const accumIcon = (ac=>{
                if (ac==='نعم') return '<span class="text-success" title="تجميع"><i class="bi bi-check-circle-fill"></i></span>';
                if (ac==='لا') return '<span class="text-danger" title="ليس تجميعًا"><i class="bi bi-x-circle-fill"></i></span>';
                return '<span class="text-warning" title="محايد"><i class="bi bi-dot"></i></span>';
            })(h.accum);
            tr.innerHTML = `
                <td><input type="checkbox" class="form-check-input allstocks-select" data-sym="${it.symbol}"></td>
                <td>${name}</td>
                <td><button class="btn btn-link p-0 allstocks-open" data-sym="${it.symbol}" title="فتح السهم">${it.symbol}</button></td>
                <td>${fmt(quot.price)}</td>
                <td class="${Number(quot.change)>=0?'text-success':'text-danger'}">${fmtSign(quot.change)}</td>
                <td class="${Number(quot.changePercent)>=0?'text-success':'text-danger'}">${fmtPct(quot.changePercent)}</td>
                <td>${fmt(quot.high)}</td>
                <td>${fmt(quot.low)}</td>
                <td>${Number(quot.volume||0).toLocaleString()}</td>
                <td class="text-center">${statusIcon}</td>
                <td class="text-center">${accumIcon}</td>
                <td>
                    <button class="btn btn-sm ${watched?'btn-outline-danger':'btn-outline-secondary'} allstocks-watch" data-sym="${it.symbol}" data-name="${name}">
                        ${watched? 'إزالة' : 'مراقبة'}
                    </button>
                </td>
            `;
            allStocksTbody.appendChild(tr);
        });
        try{
            allStocksTbody.querySelectorAll('.allstocks-watch').forEach(btn=>{
                btn.addEventListener('click', (e)=>{
                    const sym = e.currentTarget.getAttribute('data-sym');
                    const name = e.currentTarget.getAttribute('data-name');
                    if (_symbolInWatchlist(sym)) _removeFromWatchlist(sym); else _addToWatchlist({ symbol: sym, name });
                    refreshAllStocks({ selectedOnly:false, force:false });
                });
            });
            allStocksTbody.querySelectorAll('.allstocks-open').forEach(btn=>{
                btn.addEventListener('click', async (e)=>{
                    const sym = e.currentTarget.getAttribute('data-sym');
                    try{
                        const wl = _allStocksSource();
                        const found = wl.find(s=> (s.symbol||'').toUpperCase()===(sym||'').toUpperCase()) || { symbol: sym, name: sym };
                        await loadStockData(found);
                        const tabs = new bootstrap.Tab(document.getElementById('prices-tab'));
                        tabs.show();
                    }catch(_){ }
                });
            });
        }catch(_){ }
    }
    async function refreshAllStocks(opts){
        try{
            const list = _allStocksSource();
            if (!Array.isArray(list) || !list.length){ if (allStocksTbody) allStocksTbody.innerHTML = '<tr><td colspan="12" class="text-center text-muted">لا توجد قائمة سوق محفوظة — افتح تبويب السوق واضغط جلب، أو أضف أسهماً للمتابعة</td></tr>'; return; }
            try{ if (allStocksCount) allStocksCount.textContent = String(list.length); }catch(_){ }
            let target = list;
            if (opts && opts.selectedOnly){
                try{
                    const selected = Array.from(document.querySelectorAll('.allstocks-select:checked')).map(cb=> cb.getAttribute('data-sym'));
                    if (selected.length) target = list.filter(it=> selected.includes(it.symbol));
                }catch(_){ }
            }
            const rows = [];
            for (const it of target){
                try{
                    const q = await fetchLiveQuote(it.symbol);
                    rows.push({ symbol: it.symbol, name: it.name||it.displayName||'', quote: q });
                }catch(_){ rows.push({ symbol: it.symbol, name: it.name||it.displayName||'', quote: {} }); }
            }
            const map = new Map(rows.map(r=> [r.symbol, r]));
            const merged = list.map(it=> map.get(it.symbol) || { symbol: it.symbol, name: it.name, quote: {} });
            renderAllStocksTable(merged);
            _saveAllStocksCache(merged);
        }catch(e){ console.error('refreshAllStocks', e); }
    }
    if (allStocksRefreshBtn){ allStocksRefreshBtn.addEventListener('click', ()=> refreshAllStocks({ selectedOnly:false, force:true })); }
    if (allStocksRefreshSelectedBtn){ allStocksRefreshSelectedBtn.addEventListener('click', ()=> refreshAllStocks({ selectedOnly:true, force:true })); }
    if (allStocksSearch){ allStocksSearch.addEventListener('input', ()=>{ try{
        const cached = _loadAllStocksCache();
        const src = Array.isArray(cached) && cached.length ? cached : _allStocksSource().map(x=> ({ symbol:x.symbol, name:x.name||'', quote:{} }));
        renderAllStocksTable(src);
    }catch(_){ }}); }
    if (allStocksClearSearch){ allStocksClearSearch.addEventListener('click', ()=>{ if (allStocksSearch) allStocksSearch.value=''; const cached=_loadAllStocksCache(); const src=Array.isArray(cached)&&cached.length? cached : _allStocksSource().map(x=> ({ symbol:x.symbol, name:x.name||'', quote:{} })); renderAllStocksTable(src); }); }
    if (allStocksSelectAll){ allStocksSelectAll.addEventListener('change', (e)=>{ try{ const on = !!e.target.checked; document.querySelectorAll('.allstocks-select').forEach(cb=>{ cb.checked = on; }); }catch(_){ } }); }
    if (allStocksAutoRefreshSelect){
        try{
            const saved = localStorage.getItem('allStocksAutoMs') || '0';
            allStocksAutoRefreshSelect.value = saved;
            if (Number(saved)>0) _startAllStocksAuto(); else _stopAllStocksAuto();
        }catch(_){ }
        allStocksAutoRefreshSelect.addEventListener('change', (e)=>{
            const val = Number(e.target.value||'0');
            try{ localStorage.setItem('allStocksAutoMs', String(val)); }catch(_){ }
            if (val>0) _startAllStocksAuto(); else _stopAllStocksAuto();
        });
    }
    // Sorting handlers for All Stocks (status / accumulation)
    function _allStocksBaseListForSort(){
        const cached = _loadAllStocksCache();
        if (Array.isArray(cached) && cached.length) return cached;
        return _allStocksSource().map(x=> ({ symbol:x.symbol, name:x.name||'', quote:{} }));
    }
    if (allStocksStatusHeader){
        allStocksStatusHeader.addEventListener('click', ()=>{
            if (_allStocksSortField === 'status'){ _allStocksSortDir *= -1; }
            else { _allStocksSortField = 'status'; _allStocksSortDir = 1; }
            renderAllStocksTable(_allStocksBaseListForSort());
        });
    }
    if (allStocksAccumHeader){
        allStocksAccumHeader.addEventListener('click', ()=>{
            if (_allStocksSortField === 'accum'){ _allStocksSortDir *= -1; }
            else { _allStocksSortField = 'accum'; _allStocksSortDir = 1; }
            renderAllStocksTable(_allStocksBaseListForSort());
        });
    }
    if (allStocksTabBtn){ allStocksTabBtn.addEventListener('shown.bs.tab', ()=>{ const cached=_loadAllStocksCache(); if (Array.isArray(cached) && cached.length) renderAllStocksTable(cached); else renderAllStocksTable(_allStocksSource().map(x=> ({ symbol:x.symbol, name:x.name||'', quote:{} }))); }); }

    // Initial render from cache on startup so data appears instantly
    try{
        const cachedAll = _loadAllStocksCache();
        if (Array.isArray(cachedAll) && cachedAll.length){ renderAllStocksTable(cachedAll); }
    }catch(_){ }

    // On startup: render watchlist and populate last stored stock without fetching
    try {
        updateWatchlistDisplay();
        const saved = JSON.parse(localStorage.getItem('lastViewedStock') || 'null');
        if (saved && saved.symbol) {
            currentStock = saved;
            const dispName = resolveDisplayName(saved.symbol, saved.name || saved.symbol);
            currentStockName.textContent = `${dispName} (${saved.symbol})`;
            if (technicalStockName) technicalStockName.textContent = `— ${dispName} (${saved.symbol})`;
            if (financialStockName) financialStockName.textContent = `— ${dispName} (${saved.symbol})`;
            if (historyStockName) historyStockName.textContent = `— ${dispName} (${saved.symbol})`;
            const stored = JSON.parse(localStorage.getItem(`lastQuote:${saved.symbol}`) || 'null');
            if (stored && stored.d) {
                updateStockDisplay(stored.d);
                _setDataStatus(pricesDataStatus, !!stored.real);
            }
        }
    } catch(_){}

async function loadHistoricalData() {
    if (!currentStock) {
        showAlert('الرجاء اختيار سهم أولاً', 'warning');
        return;
    }

    // Set default dates if not specified
    const endDate = endDateInput.value || _riyadhTodayStr();
    const _endR = _parseLocalDate(endDate);
    const _startR = new Date(_endR.getTime() - 30*24*60*60*1000);
    const startDate = startDateInput.value || _toRiyadhYMD(_startR);

    // Update date input values
    startDateInput.value = startDate;
    endDateInput.value = endDate;

    try {
        // Show loading state
        historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">جاري التحميل...</span></div></td></tr>';
        let rows = null;
        let rowsAreReal = null;
        // Persistent cache: try localStorage first (10 minutes TTL)
        try {
            const histKeyLS = `hist:${currentStock.symbol}|${startDate}|${endDate}`;
            const stored = JSON.parse(localStorage.getItem(histKeyLS) || 'null');
            if (stored && stored.d && stored.t && (Date.now() - stored.t) <= 600000) {
                // use cache only if it already includes the requested endDate after Riyadh close
                let ok = true;
                try {
                    if (_isRiyadhMarketClosedNow()){
                        const want = _parseLocalDate(endDate).getTime();
                        const max = Math.max.apply(null, stored.d.map(r => _parseLocalDate(r.date).getTime()));
                        if (!(max >= want)) ok = false;
                    }
                } catch(_){ }
                if (ok){ rows = stored.d; rowsAreReal = !!stored.real; }
            }
        } catch(_){ }
        if (!rows && !_networkAllowed()) {
            historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">لا توجد بيانات محفوظة. اضغط "تحميل البيانات" للسحب اليدوي.</td></tr>';
            _setDataStatus(historyDataStatus, null);
            return;
        }
        if (isRealApiEnabled() && !rows) {
            // Try Finnhub candles first (better CORS)
            try {
                const from = Math.floor(_parseLocalDate(startDate).getTime() / 1000);
                const to = Math.floor((_parseLocalDate(endDate).getTime() + 86399*1000) / 1000);
                const histKeyFH = `${currentStock.symbol}|${from}|${to}|fh`;
                if (!rows) {
                    const cachedH = _cacheGet(_histCache, histKeyFH, 600000);
                    let fr;
                    if (!cachedH) {
                        const fu = `https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(currentStock.symbol)}&resolution=D&from=${from}&to=${to}&token=${encodeURIComponent(getTokenFor('finnhub'))}`;
                        fr = await _dedup(`hist:${histKeyFH}`, () => _throttledFetch(fu, {}, 'finnhub-hist', 1200));
                        if (!fr.ok) throw new Error('HTTP ' + fr.status);
                    }
                    const fj = cachedH || await fr.json();
                    if (fj && fj.s === 'ok' && Array.isArray(fj.t) && fj.t.length) {
                        rows = fj.t.map((ts, i) => ({
                            date: _toRiyadhYMD(new Date(ts * 1000)),
                            open: Number(fj.o?.[i] ?? 0).toFixed(2),
                            high: Number(fj.h?.[i] ?? 0).toFixed(2),
                            low: Number(fj.l?.[i] ?? 0).toFixed(2),
                            close: Number(fj.c?.[i] ?? 0).toFixed(2),
                            volume: Number(fj.v?.[i] ?? 0)
                        }));
                        if (!cachedH) _cacheSet(_histCache, histKeyFH, fj);
                        rowsAreReal = true;
                    }
                }
            } catch (_fin) { /* try Marketstack next */ }
            // Marketstack fallback
            if (!rows) {
                try {
                    const msKey = getTokenFor('marketstack');
                    if (msKey) {
                        const remembered = _resolvedMsVariant.get(currentStock.symbol);
                        const primary = remembered || currentStock.symbol;
                        const msUrl = `https://api.marketstack.com/v1/eod?access_key=${encodeURIComponent(msKey)}&symbols=${encodeURIComponent(primary)}&date_from=${encodeURIComponent(startDate)}&date_to=${encodeURIComponent(endDate)}&limit=1000`;
                        const msRes = await _dedup(`hist:ms:${currentStock.symbol}|${startDate}|${endDate}`,
                            () => _throttledFetch(msUrl, {}, 'marketstack-hist', 1200).then(r => r.ok ? r : fetchMarketstack(msUrl))
                        );
                        if (!msRes.ok) throw new Error('HTTP ' + msRes.status);
                        const msJson = await msRes.json();
                        const data = Array.isArray(msJson?.data) ? msJson.data : [];
                        if (data.length) {
                            rows = data.map(it => ({
                                date: String(it.date || it['date']).slice(0,10),
                                open: Number(it.open ?? 0).toFixed(2),
                                high: Number(it.high ?? 0).toFixed(2),
                                low: Number(it.low ?? 0).toFixed(2),
                                close: Number((it.close ?? it.last) ?? 0).toFixed(2),
                                volume: Number(it.volume ?? 0)
                            })).sort((a,b)=> new Date(b.date)-new Date(a.date));
                            // keep descending order as displayHistoricalData sorts; ok either way
                            rowsAreReal = true;
                        }
                    }
                } catch(_ms) { /* ignore to mock */ }
            }
        }
            if (!rows) {
                // Fallback to mock historical data
                const start = new Date(startDate);
                const end = new Date(endDate);
                const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
                rows = [];
                let currentDate = new Date(start);
                let lastClose = 100 + Math.random() * 20;
                for (let i = 0; i <= days; i++) {
                    const changePercent = (Math.random() * 4 - 2) / 100;
                    const open = lastClose * (1 + (Math.random() * 0.01 - 0.005));
                    const close = open * (1 + changePercent);
                    const high = Math.max(open, close) * (1 + Math.random() * 0.01);
                    const low = Math.min(open, close) * (1 - Math.random() * 0.01);
                    const volume = Math.floor((0.8 + Math.random() * 0.4) * 1000000);
                    lastClose = close;
                    rows.push({
                        date: currentDate.toISOString().split('T')[0],
                        open: open.toFixed(2), high: high.toFixed(2), low: low.toFixed(2), close: close.toFixed(2), volume
                    });
                    currentDate.setDate(currentDate.getDate() + 1);
                }
                rowsAreReal = false;
            }
            // Filter out today's row if market not closed yet (ensure EOD only)
            try {
                const todayR = _riyadhTodayStr();
                if (!_isRiyadhMarketClosedNow() && Array.isArray(rows)){
                    rows = rows.filter(r => String(r.date) !== todayR);
                }
            } catch(_){ }
            // Persist successful rows
            try {
                const histKeyLS = `hist:${currentStock.symbol}|${startDate}|${endDate}`;
                localStorage.setItem(histKeyLS, JSON.stringify({ d: rows, t: Date.now(), real: !!rowsAreReal }));
            } catch(_){ }
            displayHistoricalData(rows);
            try { renderHistoryCharts(rows); } catch(_) { }
            try { computeTechnicalsFromRows(rows); } catch(_){ }
            // After changing date range, try load saved AI analysis
            try { const aiSaved = _loadAIAnalysis(currentStock.symbol, startDate, endDate); if (aiSaved && aiAnalysisOutput){ const ts = new Date(aiSaved.t).toLocaleString('ar-SA-u-ca-gregory'); aiAnalysisOutput.textContent = `${aiSaved.text}${aiSaved.provider? `\n\n【${aiSaved.provider}】` : ''}`; const errEl = document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent = `آخر تحليل محفوظ: ${ts}`; _renderAIReco(aiSaved.reco||null); } else { if (aiAnalysisOutput) aiAnalysisOutput.textContent=''; const errEl=document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent=''; _renderAIReco(null); } } catch(_){ }
            _setDataStatus(historyDataStatus, !!rowsAreReal);
            _setDataStatus(technicalDataStatus, !!rowsAreReal);
        
        } catch (e) {
            console.error(e);
            showAlert('حدث خطأ أثناء تحميل البيانات التاريخية', 'danger');
            historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-danger py-4">حدث خطأ أثناء تحميل البيانات</td></tr>';
        }
    }
    
    function displayHistoricalData(data) {
        if (!historyTableBody) return;
        
        historyTableBody.innerHTML = '';
        try {
            const cap = document.getElementById('historyTableCaption');
            if (cap && currentStock){
                const name = resolveDisplayName(currentStock.symbol, currentStock.name || currentStock.displayName || '');
                cap.textContent = `${name} (${currentStock.symbol})`;
            }
        } catch(_){ }
        
        if (!data || data.length === 0) {
            try { if (technicalDateInfo) technicalDateInfo.textContent = ''; } catch(_){ }
            const row = document.createElement('tr');
            row.innerHTML = '<td colspan="6" class="text-center py-4">لا توجد بيانات تاريخية متاحة للفترة المحددة</td>';
            historyTableBody.appendChild(row);
            return;
        }
        
        // Add date range information
        const dateRangeInfo = document.createElement('div');
        dateRangeInfo.className = 'alert alert-info mb-3';
        const sDateObj = _parseLocalDate(data[data.length - 1].date);
        const eDateObj = _parseLocalDate(data[0].date);
        const startDate = sDateObj.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
        const endDate = eDateObj.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
        dateRangeInfo.textContent = `عرض البيانات من ${startDate} إلى ${endDate}`;
        try {
            if (technicalDateInfo) {
                const days = Math.max(1, Math.round((eDateObj - sDateObj)/(1000*60*60*24)) + 1);
                technicalDateInfo.textContent = `المدى: من ${startDate} إلى ${endDate} — ${days} يوم`;
            }
        } catch(_){ }
        
        const historyTab = document.getElementById('history');
        const existingInfo = historyTab.querySelector('.date-range-info');
        if (existingInfo) {
            existingInfo.remove();
        }
        dateRangeInfo.className += ' date-range-info';
        historyTab.insertBefore(dateRangeInfo, historyTab.firstChild);
        
        // Sort data by date in descending order (newest first)
        data.sort((a, b) => _parseLocalDate(b.date) - _parseLocalDate(a.date));
        
        data.forEach(item => {
            const row = document.createElement('tr');
            
            // Format the date (Gregorian/Miladi)
            const date = _parseLocalDate(item.date);
            const formattedDate = date.toLocaleDateString('ar-SA-u-ca-gregory', { year:'numeric', month:'2-digit', day:'2-digit' });
            
            // Determine if the price went up or down
            const change = parseFloat(item.close) - parseFloat(item.open);
            const changeClass = change >= 0 ? 'text-success' : 'text-danger';
            const changeIcon = change >= 0 ? '▲' : '▼';
            
            row.innerHTML = `
                <td>${formattedDate}</td>
                <td>${item.open}</td>
                <td class="${changeClass}">${item.close} <small>${changeIcon}</small></td>
                <td>${item.high}</td>
                <td>${item.low}</td>
                <td>${item.volume.toLocaleString()}</td>
            `;
            
            historyTableBody.appendChild(row);
        });
    }
    
    function clearStockDisplay() {
        currentStock = null;
        currentStockName.textContent = 'اختر سهمًا لعرض التفاصيل';
        if (technicalStockName) technicalStockName.textContent = '';
        if (financialStockName) financialStockName.textContent = '';
        if (historyStockName) historyStockName.textContent = '';
        if (technicalDateInfo) technicalDateInfo.textContent = '';
        _setDataStatus(pricesDataStatus, null);
        _setDataStatus(technicalDataStatus, null);
        _setDataStatus(financialDataStatus, null);
        _setDataStatus(historyDataStatus, null);
        try { if (aiAnalysisOutput) aiAnalysisOutput.textContent=''; const errEl=document.getElementById('aiAnalysisError'); if (errEl) errEl.textContent=''; } catch(_){ }
        
        // Clear all fields
        const clearText = '-';
        currentPriceEl.textContent = clearText;
        changeEl.textContent = clearText;
        changePercentEl.textContent = clearText;
        highPriceEl.textContent = clearText;
        lowPriceEl.textContent = clearText;
        volumeEl.textContent = clearText;
        
        // Clear technical analysis
        if (ma50El) ma50El.textContent = clearText;
        if (ma200El) ma200El.textContent = clearText;
        if (rsiEl) rsiEl.textContent = clearText;
        if (adxEl) adxEl.textContent = clearText;
        
        // Clear financial analysis
        if (epsEl) epsEl.textContent = clearText;
        if (bookValueEl) bookValueEl.textContent = clearText;
        if (peEl) peEl.textContent = clearText;
        if (roeEl) roeEl.textContent = clearText;
        if (netIncomeEl) netIncomeEl.textContent = clearText;
        if (totalAssetsEl) totalAssetsEl.textContent = clearText;
        
        // Clear historical data
        if (historyTableBody) historyTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">لا توجد بيانات لعرضها</td></tr>';
        try { const cap=document.getElementById('historyTableCaption'); if (cap) cap.textContent=''; } catch(_){ }
        
        // Clear chart if it exists
        if (technicalChart) {
            technicalChart.destroy();
            technicalChart = null;
        }
        if (priceLineChart) { try { priceLineChart.destroy(); } catch(_){} priceLineChart = null; }
        if (volumeBarChart) { try { volumeBarChart.destroy(); } catch(_){} volumeBarChart = null; }
        if (miniSparkChart) { try { miniSparkChart.destroy(); } catch(_){} miniSparkChart = null; }
        // Reset trend banner
        try {
            const banner = document.getElementById('trendBanner');
            if (banner) { banner.className = 'trend-banner neutral mb-3'; const t=banner.querySelector('.text'); if (t) t.textContent='لا اتجاه'; const h=banner.querySelector('.hint'); if (h) h.textContent='سيتم التحديث بعد حساب المؤشرات'; }
        } catch(_){ }
        try { if (aiSavedList) aiSavedList.innerHTML = '<option value="">— لا توجد تحليلات محفوظة —</option>'; } catch(_){ }
    }
    
    function showAlert(message, type) {
        // Create alert element
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 end-0 m-3`;
        alertDiv.role = 'alert';
        alertDiv.style.zIndex = '9999';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        `;
        
        // Add to the page
        document.body.appendChild(alertDiv);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            const bsAlert = new bootstrap.Alert(alertDiv);
            bsAlert.close();
        }, 5000);
    }
});