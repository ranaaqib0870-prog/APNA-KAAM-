import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import './style.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

export default function App() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [language, setLanguage] = useState('ur')

  const ur = language === 'ur'
  const copy = ur ? {
    tagline:'آپ کا گھر، آپ کی تلاش',
    welcome:'RENT MATCH میں خوش آمدید',
    intro:'اپنے اکاؤنٹ میں لاگ اِن کریں یا نیا اکاؤنٹ بنائیں۔',
    login:'لاگ اِن', signup:'اکاؤنٹ بنائیں', name:'آپ کا پورا نام',
    email:'ای میل ایڈریس', password:'پاس ورڈ', forgot:'پاس ورڈ بھول گئے؟',
    continue:'جاری رکھیں', create:'مفت اکاؤنٹ بنائیں', noAccount:'اکاؤنٹ نہیں ہے؟',
    haveAccount:'پہلے سے اکاؤنٹ ہے؟', switchLogin:'لاگ اِن کریں',
    switchSignup:'نیا اکاؤنٹ بنائیں', logout:'لاگ آؤٹ',
    signedIn:'آپ کامیابی سے لاگ اِن ہو گئے ہیں۔',
    signedUp:'اکاؤنٹ بنانے کی درخواست مکمل ہے۔ اگر ای میل تصدیق ضروری ہے تو اپنے ان باکس میں لنک کھولیں۔',
    reset:'پاس ورڈ ری سیٹ لنک آپ کی ای میل پر بھیج دیا گیا ہے۔',
    secure:'آپ کی معلومات محفوظ طریقے سے رکھی جاتی ہیں۔',
    passwordHint:'کم از کم 6 حروف', loading:'براہِ کرم انتظار کریں…',
    config:'لاگ اِن سروس ابھی کنفیگر نہیں ہوئی۔',
    logoutDone:'آپ لاگ آؤٹ ہو چکے ہیں۔'
  } : {
    tagline:'Your home, your search',
    welcome:'Welcome to RENT MATCH',
    intro:'Sign in to your account or create a new one.',
    login:'Sign in', signup:'Create account', name:'Full name',
    email:'Email address', password:'Password', forgot:'Forgot password?',
    continue:'Continue', create:'Create free account', noAccount:"Don't have an account?",
    haveAccount:'Already have an account?', switchLogin:'Sign in',
    switchSignup:'Create a new account', logout:'Log out',
    signedIn:'You are signed in successfully.',
    signedUp:'Your account request is complete. If email confirmation is required, open the link in your inbox.',
    reset:'A password reset link has been sent to your email.',
    secure:'Your information is kept secure.',
    passwordHint:'At least 6 characters', loading:'Please wait…',
    config:'Login service is not configured yet.',
    logoutDone:'You have been signed out.'
  }

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [])

  const clearMessages = () => { setError(''); setNotice('') }

  async function handleSubmit(event) {
    event.preventDefault()
    clearMessages()
    if (!supabase) { setError(copy.config); return }
    if (password.length < 6) { setError(ur ? 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔' : 'Password must be at least 6 characters.'); return }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } }
        })
        if (authError) throw authError
        if (data.session) setNotice(copy.signedIn)
        else setNotice(copy.signedUp)
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
        setNotice(copy.signedIn)
      }
    } catch (e) {
      setError(e.message || (ur ? 'کچھ غلط ہو گیا، دوبارہ کوشش کریں۔' : 'Something went wrong. Please try again.'))
    } finally { setBusy(false) }
  }

  async function handleReset() {
    clearMessages()
    if (!supabase) { setError(copy.config); return }
    if (!email.trim()) { setError(ur ? 'پہلے اپنی ای میل درج کریں۔' : 'Enter your email address first.'); return }
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
      if (authError) throw authError
      setNotice(copy.reset)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function handleLogout() {
    if (!supabase) return
    await supabase.auth.signOut()
    setNotice(copy.logoutDone)
  }

  return <main className={`page ${ur ? 'rtl' : 'ltr'}`} dir={ur ? 'rtl' : 'ltr'}>
    <header className="header">
      <a className="brand" href="/" aria-label="RENT MATCH home">
        <span className="brand-mark"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 22.5 24 7l19 15.5v19H29V29H19v12.5H5z" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round"/><path d="M17 18h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg></span>
        <span><strong>RENT MATCH</strong><small>{copy.tagline}</small></span>
      </a>
      <button className="language" onClick={() => setLanguage(ur ? 'en' : 'ur')}>{ur ? 'EN' : 'اردو'}</button>
    </header>

    <section className="auth-layout">
      <div className="visual-panel">
        <div className="visual-copy">
          <span className="eyebrow">{ur ? 'آسان • محفوظ • تیز' : 'SIMPLE • SECURE • FAST'}</span>
          <h1>{ur ? 'اپنی پسند کی جگہ، اب آسانی سے۔' : 'Find a place that feels right.'}</h1>
          <p>{ur ? 'گھر ہو یا دکان، کرائے پر دینے اور تلاش کرنے کا آسان پلیٹ فارم۔' : 'A simpler way to list and discover homes and shops for rent.'}</p>
        </div>
        <div className="house-art" aria-hidden="true">
          <div className="sun"></div><div className="house-roof"></div><div className="house-body"><div className="window"></div><div className="door"></div><div className="window second"></div></div>
          <div className="plant plant-one"></div><div className="plant plant-two"></div>
        </div>
        <div className="visual-foot"><span></span>{ur ? 'صحیح جگہ تلاش کرنے کا نیا طریقہ' : 'A better way to find your next place'}</div>
      </div>

      <div className="form-side">
        <div className="auth-card">
          <div className="mobile-brand"><span className="brand-mark"><svg viewBox="0 0 48 48"><path d="M5 22.5 24 7l19 15.5v19H29V29H19v12.5H5z" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round"/></svg></span><strong>RENT MATCH</strong></div>
          {session ? <div className="success-state">
            <div className="success-icon">✓</div>
            <h2>{ur ? 'آپ کا اکاؤنٹ تیار ہے!' : 'You are signed in!'}</h2>
            <p>{copy.signedIn}</p>
            <div className="user-email">{session.user.email}</div>
            <button className="primary-button" onClick={handleLogout}>{copy.logout}</button>
          </div> : <>
            <div className="card-heading">
              <span className="mini-label">{ur ? 'RENT MATCH اکاؤنٹ' : 'YOUR RENT MATCH ACCOUNT'}</span>
              <h2>{copy.welcome}</h2>
              <p>{copy.intro}</p>
            </div>
            <div className="tabs">
              <button className={mode === 'login' ? 'active' : ''} onClick={() => {setMode('login');clearMessages()}}>{copy.login}</button>
              <button className={mode === 'signup' ? 'active' : ''} onClick={() => {setMode('signup');clearMessages()}}>{copy.signup}</button>
            </div>
            <form onSubmit={handleSubmit}>
              {mode === 'signup' && <label>{copy.name}<input value={fullName} onChange={e=>setFullName(e.target.value)} placeholder={ur ? 'مثلاً علی احمد' : 'e.g. Ali Ahmed'} autoComplete="name" required /></label>}
              <label>{copy.email}<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required /></label>
              <label>{copy.password}
                <div className="password-wrap"><input type={showPassword ? 'text' : 'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={copy.passwordHint} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={6}/><button type="button" className="show-password" onClick={()=>setShowPassword(!showPassword)}>{showPassword ? (ur ? 'چھپائیں' : 'Hide') : (ur ? 'دکھائیں' : 'Show')}</button></div>
              </label>
              {mode === 'login' && <button type="button" className="forgot" onClick={handleReset}>{copy.forgot}</button>}
              {error && <div className="alert error" role="alert">{error}</div>}
              {notice && <div className="alert success" role="status">{notice}</div>}
              <button className="primary-button" type="submit" disabled={busy}>{busy ? copy.loading : mode === 'login' ? copy.continue : copy.create}<span>←</span></button>
            </form>
            <div className="switch-mode">{mode === 'login' ? copy.noAccount : copy.haveAccount} <button onClick={()=>{setMode(mode === 'login' ? 'signup' : 'login');clearMessages()}}>{mode === 'login' ? copy.switchSignup : copy.switchLogin}</button></div>
          </>}
          <div className="secure-note"><span>♢</span>{copy.secure}</div>
        </div>
        <footer>© {new Date().getFullYear()} RENT MATCH <span>•</span> {ur ? 'تمام حقوق محفوظ ہیں' : 'All rights reserved'}</footer>
      </div>
    </section>
  </main>
}
