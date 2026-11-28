import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null
const money = n => new Intl.NumberFormat('en-PK').format(Number(n || 0))
const packages = [
  {type:'premium',name:'7 دن Premium',days:7,price:300},
  {type:'premium',name:'15 دن Premium',days:15,price:500},
  {type:'premium',name:'30 دن Premium',days:30,price:900},
  {type:'agent',name:'Starter Agent',days:7,price:500},
  {type:'agent',name:'Professional Agent',days:15,price:900},
  {type:'agent',name:'Business Agent',days:30,price:1500},
]
export default function App() {
  const [session,setSession] = useState(null)
  const [profile,setProfile] = useState(null)
  const [listings,setListings] = useState([])
  const [adminData,setAdminData] = useState({payments:[],listings:[],reports:[]})
  const isAdmin = session?.user?.app_metadata?.role === 'admin'
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [tab,setTab] = useState('home')
  const [lang,setLang] = useState('ur')
  const [city,setCity] = useState('')
  const [area,setArea] = useState('')
  const [search,setSearch] = useState('')
  const [kind,setKind] = useState('all')
  const [authMode,setAuthMode] = useState('login')
  const [auth,setAuth] = useState({email:'',password:'',full_name:''})
  const [form,setForm] = useState({property_type:'house',listing_title:'',city:'',area:'',address:'',monthly_rent:'',advance_amount:'',size_value:'',size_unit:'marla',contact_phone:'',description:''})
  const [files,setFiles] = useState([])
  const [payment,setPayment] = useState({package:packages[0],method:'easypaisa',file:null})
  const ur = lang === 'ur'
  const t = (u,e) => ur ? u : e

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(({data}) => setSession(data.session))
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => setSession(s))
    return () => subscription.unsubscribe()
  },[])
  useEffect(() => {
    if (!session || !supabase) { setProfile(null); return }
    supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle().then(({data}) => setProfile(data))
  },[session])
  useEffect(() => { loadListings() },[city,area,kind])
  async function loadListings() {
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    let q = supabase.from('listings').select('*').eq('status','active').order('is_promoted',{ascending:false}).order('created_at',{ascending:false}).limit(60)
    if (city.trim()) q = q.ilike('city',`%${city.trim()}%`)
    if (area.trim()) q = q.ilike('area',`%${area.trim()}%`)
    if (kind !== 'all') q = q.eq('property_type',kind)
    const {data,error} = await q
    if (error) setMessage(error.message)
    setListings(data || [])
    setLoading(false)
  }
  async function loadAdminData() {
    if (!supabase || !isAdmin) return
    const [payments,adminListings,reports] = await Promise.all([
      supabase.from('payment_requests').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('listings').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('listing_reports').select('*').order('created_at',{ascending:false}).limit(100)
    ])
    if (payments.error || adminListings.error || reports.error) { setMessage(payments.error?.message || adminListings.error?.message || reports.error?.message); return }
    const withProofs = await Promise.all((payments.data||[]).map(async p => {
      const {data} = await supabase.storage.from('payment-proofs').createSignedUrl(p.screenshot_url,300)
      return {...p,proofUrl:data?.signedUrl||''}
    }))
    setAdminData({payments:withProofs,listings:adminListings.data||[],reports:reports.data||[]})
  }
  useEffect(() => { if (tab === 'admin' && isAdmin) loadAdminData() },[tab,isAdmin])
  async function reviewPayment(id,approve) {
    const note = approve ? '' : (window.prompt('مسترد کرنے کی وجہ لکھیں') || '')
    if (!approve && !note.trim()) return
    setBusy(true)
    const {error} = await supabase.rpc('admin_review_payment',{p_request_id:id,p_approve:approve,p_note:note})
    setBusy(false)
    setMessage(error?.message || (approve?'ادائیگی منظور، پیکج فعال ہوگیا۔':'درخواست مسترد کردی گئی۔'))
    if (!error) loadAdminData()
  }
  async function moderateListing(id,status) {
    setBusy(true); const {error} = await supabase.from('listings').update({status}).eq('id',id); setBusy(false)
    setMessage(error?.message || 'لسٹنگ کی حالت تبدیل ہوگئی۔'); if (!error) { loadAdminData(); loadListings() }
  }
  async function moderateReport(id,status) {
    setBusy(true); const {error} = await supabase.from('listing_reports').update({status}).eq('id',id); setBusy(false)
    setMessage(error?.message || 'رپورٹ اپ ڈیٹ ہوگئی۔'); if (!error) loadAdminData()
  }
  const visible = useMemo(() => listings.filter(x => !search || [x.listing_title,x.city,x.area,x.description].join(' ').toLowerCase().includes(search.toLowerCase())),[listings,search])
  async function signIn(e) {
    e.preventDefault(); if (!supabase) return
    setBusy(true); setMessage('')
    const result = authMode === 'signup'
      ? await supabase.auth.signUp({email:auth.email,password:auth.password,options:{data:{full_name:auth.full_name}}})
      : await supabase.auth.signInWithPassword({email:auth.email,password:auth.password})
    setBusy(false)
    setMessage(result.error?.message || (authMode === 'signup' ? t('اکاؤنٹ بنانے کے بعد ای میل کی تصدیق کریں۔','Account created. Please verify your email.') : t('خوش آمدید!','Welcome back!')))
  }
  async function socialLogin(provider) {
    if (!supabase) return
    const {error} = await supabase.auth.signInWithOAuth({provider,options:{redirectTo:location.origin}})
    if (error) setMessage(error.message)
  }
  async function logout() { await supabase?.auth.signOut(); setTab('home') }
  async function createListing(e) {
    e.preventDefault()
    if (!session) { setTab('account'); setMessage(t('لسٹنگ لگانے کے لیے پہلے لاگ اِن کریں۔','Please sign in to post a listing.')); return }
    if (!supabase) return
    setBusy(true); setMessage('')
    const media = []
    for (const f of files.slice(0,5)) {
      const path = `${session.user.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.-]/g,'_')}`
      const {error:upErr} = await supabase.storage.from('listing-media').upload(path,f,{upsert:false})
      if (upErr) { setMessage(upErr.message); setBusy(false); return }
      const {data} = supabase.storage.from('listing-media').getPublicUrl(path)
      media.push(data.publicUrl)
    }
    const payload = {...form,user_id:session.user.id,monthly_rent:Number(form.monthly_rent),advance_amount:Number(form.advance_amount || 0),size_value:form.size_value ? Number(form.size_value) : null,media_urls:media}
    const {error} = await supabase.from('listings').insert(payload)
    setBusy(false)
    if (error) setMessage(error.message)
    else { setMessage(t('آپ کی پراپرٹی کامیابی سے شامل ہوگئی۔','Your property has been posted.')); setForm({...form,listing_title:'',monthly_rent:'',advance_amount:'',description:''}); setFiles([]); setTab('home'); loadListings() }
  }
  async function submitRequirement(e) {
    e.preventDefault()
    if (!session) { setTab('account'); setMessage(t('درخواست دینے کے لیے لاگ اِن کریں۔','Please sign in first.')); return }
    const fd = new FormData(e.currentTarget)
    const payload = {user_id:session.user.id,property_type:fd.get('property_type'),city:fd.get('city'),area:fd.get('area'),min_rent:fd.get('min_rent') ? Number(fd.get('min_rent')) : null,max_rent:fd.get('max_rent') ? Number(fd.get('max_rent')) : null,details:fd.get('details')}
    const {error} = await supabase.from('property_requirements').insert(payload)
    setMessage(error?.message || t('آپ کی ضرورت درج ہوگئی۔','Your requirement has been saved.'))
    e.currentTarget.reset()
  }
  async function submitPayment(e) {
    e.preventDefault()
    if (!session) { setTab('account'); setMessage(t('پیکج خریدنے کے لیے لاگ اِن کریں۔','Please sign in to continue.')); return }
    if (!payment.file) { setMessage(t('ادائیگی کا اسکرین شاٹ منتخب کریں۔','Please attach payment screenshot.')); return }
    setBusy(true)
    const path = `${session.user.id}/${Date.now()}-${payment.file.name.replace(/[^a-zA-Z0-9.-]/g,'_')}`
    const up = await supabase.storage.from('payment-proofs').upload(path,payment.file)
    if (up.error) { setBusy(false); setMessage(up.error.message); return }
    const p = payment.package
    // Keep the proof in the private bucket; store only its object path.
    const {error} = await supabase.from('payment_requests').insert({user_id:session.user.id,package_type:p.type,package_name:p.name,amount_pkr:p.price,payment_method:payment.method,screenshot_url:path})
    setBusy(false)
    setMessage(error?.message || t('درخواست موصول ہوگئی۔ منظوری کے بعد پیکج فعال ہوگا۔','Payment request received. Package activates after admin approval.'))
  }
  function locate() {
    if (!navigator.geolocation) { setMessage(t('آپ کے فون میں لوکیشن دستیاب نہیں۔','Location is unavailable on this device.')); return }
    setMessage(t('آپ کی لوکیشن تلاش کی جا رہی ہے...','Finding your location...'))
    navigator.geolocation.getCurrentPosition(async pos => {
      try {
        const {latitude,longitude} = pos.coords
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=16&accept-language=ur`
        const response = await fetch(url, {headers:{'Accept':'application/json'}})
        if (!response.ok) throw new Error('Geocoding unavailable')
        const result = await response.json()
        const a = result.address || {}
        const detectedCity = a.city || a.town || a.village || a.municipality || a.county || ''
        const detectedArea = a.suburb || a.neighbourhood || a.city_district || a.quarter || ''
        if (!detectedCity && !detectedArea) throw new Error('Area not found')
        setCity(detectedCity || detectedArea)
        setArea(detectedArea && detectedArea !== detectedCity ? detectedArea : '')
        setMessage(t('آپ کا علاقہ خود منتخب ہوگیا۔ پراپرٹیز لوڈ ہو رہی ہیں۔','Your area was detected. Loading nearby listings.'))
      } catch {
        setMessage(t('لوکیشن ملی، مگر علاقہ معلوم نہ ہو سکا۔ شہر خود درج کریں۔','Location found, but area lookup failed. Please enter your city manually.'))
      }
    },() => setMessage(t('لوکیشن کی اجازت نہیں ملی۔ آپ شہر خود منتخب کر سکتے ہیں۔','Location permission denied. You can choose a city manually.')), {enableHighAccuracy:false,timeout:12000,maximumAge:300000})
  }
  return <div className="app" dir={ur?'rtl':'ltr'}>
    <header className="topbar"><a className="brand" onClick={()=>setTab('home')}><span className="brand-mark">R</span><span>RENT <b>MATCH</b><small>{t('صحیح جگہ، آسان تلاش','Find your place')}</small></span></a><div className="top-actions"><button className="lang" onClick={()=>setLang(ur?'en':'ur')}>{ur?'EN':'اردو'}</button>{session?<button className="outline small" onClick={logout}>{t('لاگ آؤٹ','Logout')}</button>:<button className="primary small" onClick={()=>setTab('account')}>{t('لاگ اِن','Login')}</button>}</div></header>
    <main>
      <section className="hero"><div className="hero-copy"><span className="eyebrow">{t('گھر اور دکان کرائے پر','HOMES & SHOPS FOR RENT')}</span><h1>{t('اپنی پسند کی جگہ','Find a place')}<br/><em>{t('آسانی سے تلاش کریں','that feels right.')}</em></h1><p>{t('گھر یا دکان تلاش کریں، یا اپنی پراپرٹی ہزاروں لوگوں تک پہنچائیں۔','Discover rental homes and shops, or list your property for people looking.')}</p><div className="hero-buttons"><button className="white-btn" onClick={()=>setTab('post')}>{t('پراپرٹی لسٹ کریں','List a property')} <span>↗</span></button><button className="hero-link" onClick={()=>setTab('need')}>{t('مجھے پراپرٹی چاہیے','I need a property')} ←</button></div></div><div className="hero-art"><div className="art-circle"></div><div className="building"><div className="roof"></div><div className="windows"><i/><i/><i/><i/><i/><i/></div><div className="door"></div></div><div className="floating-card"><span>⌂</span><div><b>{t('آپ کی نئی جگہ','Your next place')}</b><small>{t('یہیں سے شروع ہوتی ہے','starts here')}</small></div><strong>✓</strong></div></div></section>
      <section className="search-panel"><div className="search-head"><div><span className="eyebrow">{t('اپنی پراپرٹی تلاش کریں','SEARCH LISTINGS')}</span><h2>{t('کیا تلاش کر رہے ہیں؟','What are you looking for?')}</h2></div><button className="location-btn" onClick={locate}>⌖ {t('میری لوکیشن','My location')}</button></div><div className="filters"><label><span>{t('شہر','City')}</span><input value={city} onChange={e=>setCity(e.target.value)} placeholder={t('مثلاً لاہور، خوشاب','e.g. Lahore, Khushab')}/></label><label><span>{t('علاقہ','Area')}</span><input value={area} onChange={e=>setArea(e.target.value)} placeholder={t('علاقہ منتخب کریں','Enter area')}/></label><label><span>{t('پراپرٹی کی قسم','Property type')}</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">{t('تمام پراپرٹیز','All properties')}</option><option value="house">{t('گھر','House')}</option><option value="shop">{t('دکان','Shop')}</option></select></label><button className="primary search-btn" onClick={loadListings}>{t('تلاش کریں','Search')} ⌕</button></div><input className="quick-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('نام، شہر یا علاقے سے تلاش کریں...','Search by title, city or area...')}/></section>
      <section className="listing-section"><div className="section-heading"><div><span className="eyebrow">{t('تازہ پراپرٹیز','LATEST LISTINGS')}</span><h2>{t('نئی شامل کی گئی پراپرٹیز','Recently added properties')}</h2></div><button className="text-btn" onClick={()=>{setCity('');setArea('');setKind('all');setSearch('')}}>{t('تمام دیکھیں','View all')} ←</button></div>
      {loading?<div className="empty">{t('پراپرٹیز لوڈ ہو رہی ہیں...','Loading listings...')}</div>:visible.length===0?<div className="empty"><div className="empty-icon">⌂</div><h3>{t('ابھی کوئی پراپرٹی موجود نہیں','No properties yet')}</h3><p>{t('فلٹر تبدیل کریں یا پہلی پراپرٹی آپ لسٹ کریں۔','Try another filter or be the first to list a property.')}</p><button className="primary" onClick={()=>setTab('post')}>{t('پراپرٹی لسٹ کریں','List property')}</button></div>:<div className="cards">{visible.map(item=><article className="property-card" key={item.id}><div className="property-photo">{item.media_urls?.[0]?<img src={item.media_urls[0]} alt={item.listing_title}/>:<div className="photo-placeholder"><span>⌂</span><small>RENT MATCH</small></div>}{item.is_promoted&&<b className="featured">{t('نمایاں','FEATURED')}</b>}<span className="type-tag">{item.property_type==='shop'?t('دکان','SHOP'):t('گھر','HOUSE')}</span></div><div className="property-info"><h3>{item.listing_title}</h3><p className="place">⌖ {item.area}, {item.city}</p><div className="price">Rs {money(item.monthly_rent)} <small>/{t('ماہ','month')}</small></div><div className="property-meta"><span>↗ {item.size_value||'—'} {item.size_unit||''}</span><span>{t('ایڈوانس','Advance')}: {money(item.advance_amount)}</span></div><a className="contact" href={`tel:${item.contact_phone}`}>☎ {t('رابطہ کریں','Contact owner')}</a></div></article>)}</div>}</section>
      <section className="feature-strip"><div><span>01</span><b>{t('آسان تلاش','Easy search')}</b><small>{t('شہر اور علاقے کے مطابق','By city and area')}</small></div><div><span>02</span><b>{t('براہِ راست رابطہ','Direct contact')}</b><small>{t('مالک سے سیدھی بات','Talk to the owner')}</small></div><div><span>03</span><b>{t('اپنی لسٹنگ','Your listing')}</b><small>{t('اپنی پراپرٹی خود شامل کریں','Post your property')}</small></div></section>
      {tab==='post'&&<section className="form-panel"><div className="section-heading"><div><span className="eyebrow">{t('اپنی پراپرٹی شامل کریں','CREATE LISTING')}</span><h2>{t('پراپرٹی کی تفصیل','Property details')}</h2></div><button className="text-btn" onClick={()=>setTab('home')}>✕</button></div><form onSubmit={createListing} className="form-grid"><label>{t('قسم','Type')}<select value={form.property_type} onChange={e=>setForm({...form,property_type:e.target.value})}><option value="house">{t('گھر','House')}</option><option value="shop">{t('دکان','Shop')}</option></select></label><label>{t('عنوان','Title')}<input required value={form.listing_title} onChange={e=>setForm({...form,listing_title:e.target.value})} placeholder={t('مثلاً دو کمروں کا گھر','e.g. 2-bedroom house')}/></label><label>{t('شہر','City')}<input required value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label><label>{t('علاقہ','Area')}<input required value={form.area} onChange={e=>setForm({...form,area:e.target.value})}/></label><label>{t('مکمل پتہ (اختیاری)','Address (optional)')}<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label><label>{t('ماہانہ کرایہ (روپے)','Monthly rent (PKR)')}<input required type="number" min="0" value={form.monthly_rent} onChange={e=>setForm({...form,monthly_rent:e.target.value})}/></label><label>{t('ایڈوانس (روپے)','Advance (PKR)')}<input type="number" min="0" value={form.advance_amount} onChange={e=>setForm({...form,advance_amount:e.target.value})}/></label><div className="inline-fields"><label>{t('سائز','Size')}<input type="number" value={form.size_value} onChange={e=>setForm({...form,size_value:e.target.value})}/></label><label>{t('یونٹ','Unit')}<select value={form.size_unit} onChange={e=>setForm({...form,size_unit:e.target.value})}><option value="marla">Marla</option><option value="sqft">Sq ft</option><option value="kanal">Kanal</option></select></label></div><label>{t('رابطہ نمبر','Contact phone')}<input required value={form.contact_phone} onChange={e=>setForm({...form,contact_phone:e.target.value})} placeholder="03xxxxxxxxx"/></label><label className="wide">{t('تفصیل','Description')}<textarea rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><label className="wide upload">{t('تصاویر / ویڈیو (زیادہ سے زیادہ 5)','Photos / video (max 5)')}<input type="file" accept="image/png,image/jpeg,image/webp,video/mp4" multiple onChange={e=>setFiles([...e.target.files].slice(0,5))}/><small>{files.length} / 5 {t('فائلیں منتخب','files selected')}</small></label><button className="primary wide" disabled={busy}>{busy?t('محفوظ ہو رہا ہے...','Saving...'):t('پراپرٹی شائع کریں','Publish property')}</button></form></section>}
      {tab==='need'&&<section className="form-panel"><div className="section-heading"><div><span className="eyebrow">{t('اپنی ضرورت بتائیں','PROPERTY REQUEST')}</span><h2>{t('آپ کو کیسی پراپرٹی چاہیے؟','Tell us what you need')}</h2></div><button className="text-btn" onClick={()=>setTab('home')}>✕</button></div><form className="form-grid" onSubmit={submitRequirement}><label>{t('قسم','Type')}<select name="property_type"><option value="house">{t('گھر','House')}</option><option value="shop">{t('دکان','Shop')}</option></select></label><label>{t('شہر','City')}<input name="city" required/></label><label>{t('علاقہ','Area')}<input name="area"/></label><label>{t('کم از کم کرایہ','Min rent')}<input name="min_rent" type="number"/></label><label>{t('زیادہ سے زیادہ کرایہ','Max rent')}<input name="max_rent" type="number"/></label><label className="wide">{t('مزید تفصیل','Details')}<textarea name="details" rows="3"/></label><button className="primary wide">{t('درخواست جمع کریں','Submit request')}</button></form></section>}
      {tab==='account'&&<section className="form-panel account-panel"><span className="eyebrow">{t('آپ کا اکاؤنٹ','YOUR ACCOUNT')}</span><h2>{session?t('خوش آمدید','Welcome'):t('RENT MATCH میں شامل ہوں','Join RENT MATCH')}</h2>{session?<div className="account-info"><p>{session.user.email}</p><p>{profile?.full_name||''}</p><button className="outline" onClick={logout}>{t('لاگ آؤٹ','Logout')}</button></div>:<><div className="switcher"><button className={authMode==='login'?'selected':''} onClick={()=>setAuthMode('login')}>{t('لاگ اِن','Login')}</button><button className={authMode==='signup'?'selected':''} onClick={()=>setAuthMode('signup')}>{t('نیا اکاؤنٹ','Sign up')}</button></div><form className="auth-form" onSubmit={signIn}>{authMode==='signup'&&<input placeholder={t('آپ کا نام','Your name')} value={auth.full_name} onChange={e=>setAuth({...auth,full_name:e.target.value})}/>}<input type="email" required placeholder="Email" value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/><input type="password" required minLength="6" placeholder={t('پاس ورڈ (کم از کم 6 حروف)','Password (min 6 characters)')} value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/><button className="primary" disabled={busy}>{busy?t('انتظار کریں...','Please wait...'):authMode==='signup'?t('اکاؤنٹ بنائیں','Create account'):t('لاگ اِن کریں','Sign in')}</button></form><div className="social-row"><button className="outline" onClick={()=>socialLogin('google')}>Google</button><button className="outline" onClick={()=>socialLogin('facebook')}>Facebook</button></div><small className="muted">{t('Google/Facebook لاگ اِن کے لیے Supabase میں OAuth credentials فعال کرنا باقی ہے۔','Google/Facebook sign-in requires OAuth credentials to be configured in Supabase.')}</small></>}</section>}
      {tab==='plans'&&<section className="form-panel"><span className="eyebrow">{t('پریمیم اور ایجنٹ پیکجز','MEMBERSHIP PLANS')}</span><h2>{t('اپنا پیکج منتخب کریں','Choose your plan')}</h2><div className="plan-grid">{packages.map(p=><button className={payment.package.name===p.name?'plan selected-plan':'plan'} key={p.name} onClick={()=>setPayment({...payment,package:p})}><small>{p.type==='agent'?'AGENT':'PREMIUM'}</small><b>{p.name}</b><strong>Rs {money(p.price)}</strong><span>{p.days} {t('دن','days')}</span></button>)}</div><form className="auth-form" onSubmit={submitPayment}><label>{t('ادائیگی کا طریقہ','Payment method')}<select value={payment.method} onChange={e=>setPayment({...payment,method:e.target.value})}><option value="easypaisa">EasyPaisa</option><option value="jazzcash">JazzCash</option></select></label><label>{t('ادائیگی کا اسکرین شاٹ','Payment screenshot')}<input type="file" accept="image/*" onChange={e=>setPayment({...payment,file:e.target.files?.[0]||null})}/></label><button className="primary" disabled={busy}>{t('ادائیگی کی درخواست بھیجیں','Submit payment request')}</button><small className="muted">{t('پیکج صرف ایڈمن کی منظوری کے بعد فعال ہوگا۔','The package activates only after admin approval.')}</small></form></section>}
      {tab==='admin'&&<section className="form-panel admin-panel">
        <div className="section-heading"><div><span className="eyebrow">SECURE ADMIN AREA</span><h2>ایڈمن ڈیش بورڈ</h2></div><button className="text-btn" onClick={()=>setTab('home')}>✕</button></div>
        {!isAdmin?<div className="empty"><h3>ایڈمن رسائی دستیاب نہیں</h3><p>اس اکاؤنٹ کے لیے Supabase Auth میں app_metadata.role = admin مقرر ہونا ضروری ہے۔</p></div>:<>
          <div className="admin-stats"><div><b>{adminData.payments.filter(x=>x.status==='pending').length}</b><span>زیرِ التوا ادائیگیاں</span></div><div><b>{adminData.listings.filter(x=>x.status==='active').length}</b><span>فعال لسٹنگز</span></div><div><b>{adminData.reports.filter(x=>x.status==='open').length}</b><span>نئی رپورٹس</span></div></div>
          <h3 className="admin-title">ادائیگیوں کی درخواستیں</h3>
          {adminData.payments.length===0?<p className="muted">کوئی ادائیگی موصول نہیں ہوئی۔</p>:adminData.payments.map(p=><article className="admin-card" key={p.id}><div><b>{p.package_name}</b><small>{p.payment_method} · Rs {money(p.amount_pkr)} · {p.status}</small><small>User: {p.user_id}</small>{p.proofUrl&&<a href={p.proofUrl} target="_blank" rel="noreferrer">اسکرین شاٹ دیکھیں</a>}</div>{p.status==='pending'?<div className="admin-actions"><button className="primary" disabled={busy} onClick={()=>reviewPayment(p.id,true)}>منظور</button><button className="outline" disabled={busy} onClick={()=>reviewPayment(p.id,false)}>مسترد</button></div>:null}</article>)}
          <h3 className="admin-title">پراپرٹی لسٹنگز</h3>
          {adminData.listings.map(x=><article className="admin-card" key={x.id}><div><b>{x.listing_title}</b><small>{x.city}، {x.area} · Rs {money(x.monthly_rent)} · {x.status}</small><small>{x.user_id}</small></div><div className="admin-actions">{x.status!=='active'&&<button className="primary" disabled={busy} onClick={()=>moderateListing(x.id,'active')}>فعال</button>}{x.status!=='rejected'&&<button className="outline" disabled={busy} onClick={()=>moderateListing(x.id,'rejected')}>مسترد</button>}{x.status!=='removed'&&<button className="outline" disabled={busy} onClick={()=>moderateListing(x.id,'removed')}>ہٹائیں</button>}</div></article>)}
          <h3 className="admin-title">صارفین کی رپورٹس</h3>
          {adminData.reports.length===0?<p className="muted">کوئی رپورٹ نہیں۔</p>:adminData.reports.map(r=><article className="admin-card" key={r.id}><div><b>{r.reason}</b><small>{r.details||'تفصیل نہیں'} · {r.status}</small><small>Listing: {r.listing_id}</small></div><div className="admin-actions"><button className="outline" disabled={busy} onClick={()=>moderateReport(r.id,'reviewing')}>جائزہ</button><button className="primary" disabled={busy} onClick={()=>moderateReport(r.id,'resolved')}>حل ہوگئی</button><button className="outline" disabled={busy} onClick={()=>moderateReport(r.id,'dismissed')}>خارج</button></div></article>)}
        </>}
      </section>}
      {message&&<div className="toast"><span>{message}</span><button onClick={()=>setMessage('')}>×</button></div>}
    </main>
    <nav className="bottom-nav"><button className={tab==='home'?'active':''} onClick={()=>setTab('home')}><span>⌂</span>{t('ہوم','Home')}</button>{isAdmin&&<button className={tab==='admin'?'active':''} onClick={()=>setTab('admin')}><span>⚙</span>Admin</button>}<button className={tab==='post'?'active':''} onClick={()=>setTab('post')}><span>＋</span>{t('لسٹ کریں','List')}</button><button className={tab==='need'?'active':''} onClick={()=>setTab('need')}><span>⌕</span>{t('ضرورت','Request')}</button><button className={tab==='plans'?'active':''} onClick={()=>setTab('plans')}><span>✧</span>{t('پیکجز','Plans')}</button><button className={tab==='account'?'active':''} onClick={()=>setTab('account' )}><span>♙</span>{t('اکاؤنٹ','Account')}</button></nav>
    <footer>© 2026 RENT MATCH <span>{t('آپ کی پراپرٹی، آپ کی مرضی','Your property. Your choice.')}</span></footer>
  </div>
}
