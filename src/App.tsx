import React, { useState, useRef, useEffect, useCallback } from 'react';
import { saveAccount, getAccountByName, updateAccountPin } from './accountStore';
import { 
  Dumbbell, 
  Plus, 
  Flame, 
  Utensils, 
  TrendingUp, 
  User, 
  Settings, 
  Bell, 
  Send, 
  MessageSquare, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  ChefHat,
  LogOut,
  Scale,
  BrainCircuit,
  Bot,
  BicepsFlexed,
  Trash2,
  ArrowRight,
  Target,
  Zap,
  Lock,
  ShieldCheck,
  Delete
} from 'lucide-react';

// ─────────────────────────────────────────────
// ONBOARDING / LOGIN PAGE
// ─────────────────────────────────────────────
function LoginPage({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(1);
  const [authMode, setAuthMode] = useState<'signup' | 'signin' | 'recover'>('signup');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinPhase, setPinPhase] = useState<'set' | 'confirm'>('set');
  const [signinName, setSigninName] = useState('');
  const [signinPin, setSigninPin] = useState('');
  const [recoveryWord, setRecoveryWord] = useState('');
  const [recoveryName, setRecoveryName] = useState('');
  const [recoveryAnswer, setRecoveryAnswer] = useState('');
  const [recoveryWordLabel, setRecoveryWordLabel] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [signinError, setSigninError] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState('');
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  const totalSteps = 4;
  const isRecoveryFormValid = recoveryName.trim() && recoveryAnswer.trim() && newPin.length === 4 && confirmNewPin.length === 4;

  const validateStep = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (step === 1) {
      if (!name.trim()) newErrors.name = 'Name is required';
      else if (!/^[A-Za-z\s.'-]+$/.test(name.trim())) newErrors.name = 'Name can only contain letters and spaces';
      if (!age || isNaN(Number(age)) || Number(age) < 10 || Number(age) > 100)
        newErrors.age = 'Enter a valid age (10–100)';
    }
    if (step === 2) {
      if (!height || isNaN(Number(height)) || Number(height) < 100 || Number(height) > 250)
        newErrors.height = 'Enter a valid height in cm (100–250)';
      if (!weight || isNaN(Number(weight)) || Number(weight) < 30 || Number(weight) > 300)
        newErrors.weight = 'Enter a valid weight in kg (30–300)';
    }
    if (step === 3) {
      if (!goal.trim()) newErrors.goal = 'Please enter your fitness objective';
    }
    if (step === 4) {
      if (!recoveryWord.trim()) newErrors.recoveryWord = 'Add a recovery word to reset your PIN later';
      if (pin.length !== 4) newErrors.pin = 'PIN must be exactly 4 digits';
      if (pinPhase === 'confirm' && confirmPin !== pin)
        newErrors.pin = 'PINs do not match. Try again.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePrevious = () => {
    if (step > 1) {
      setStep(step - 1);
      setErrors({});
    }
  };

  const handleNext = () => {
    if (step === 4) {
      // PIN flow handled separately by numpad buttons
      return;
    }
    if (!validateStep()) return;
    if (step < totalSteps) {
      setIsAnimatingOut(true);
      setTimeout(() => {
        setStep(s => s + 1);
        setIsAnimatingOut(false);
      }, 220);
    } else {
      handleSubmit();
    }
  };

  const handlePinDigit = async (digit: string) => {
    const current = pinPhase === 'set' ? pin : confirmPin;
    if (current.length >= 4) return;
    const updated = current + digit;

    if (pinPhase === 'set') {
      setPin(updated);
      setErrors({});
      if (updated.length === 4) {
        setPinPhase('confirm');
        setConfirmPin('');
      }
    } else {
      setConfirmPin(updated);
      setErrors({});
      if (updated.length === 4) {
        setTimeout(() => {
          void handlePinComplete();
        }, 120);
      }
    }
  };

  const handlePinDelete = () => {
    if (pinPhase === 'set') setPin(p => p.slice(0, -1));
    else setConfirmPin(p => p.slice(0, -1));
    setErrors({});
  };

  const handlePinComplete = async () => {
    if (pinPhase === 'set') {
      if (pin.length !== 4) {
        setErrors({ pin: 'Enter a 4-digit PIN first.' });
        return;
      }
      setPinPhase('confirm');
      setConfirmPin('');
      setErrors({});
      return;
    }

    if (confirmPin.length !== 4) {
      return;
    }

    if (confirmPin === pin) {
      await handleSubmit(pin);
    } else {
      setErrors({ pin: 'PINs do not match. Please try again.' });
      setTimeout(() => {
        setPin('');
        setConfirmPin('');
        setPinPhase('set');
        setErrors({});
      }, 1000);
    }
  };

  const handleSubmit = async (chosenPin?: string) => {
    const finalPin = chosenPin || pin;
    if (!finalPin) return;
    if (!recoveryWord.trim()) {
      setErrors({ recoveryWord: 'Please create a recovery word for password recovery.' });
      setStep(4);
      return;
    }

    const profileName = sanitize(name.trim(), 80);
    const existingAccount = await getAccountByName(profileName);
    if (existingAccount) {
      setErrors({ name: 'This username already exists. Please choose another name.' });
      setStep(1);
      return;
    }

    const hashed = await hashPin(finalPin);
    const profileGoal = sanitize(goal.trim(), 200);

    localStorage.setItem('athlete_name', profileName);
    localStorage.setItem('athlete_age', age);
    localStorage.setItem('athlete_gender', gender);
    localStorage.setItem('athlete_height', height);
    localStorage.setItem('athlete_weight', weight);
    localStorage.setItem('athlete_goal', profileGoal);
    localStorage.setItem('athlete_onboarded', 'true');
    localStorage.setItem('athlete_pin', hashed);

    const savedAccount = await saveAccount({
      name: profileName,
      age,
      gender,
      height,
      weight,
      goal: profileGoal,
      pinHash: hashed,
      recoveryWord: recoveryWord.trim().toLowerCase(),
    });

    onComplete();
  };

  const handleUsernameCheck = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      setErrors(prev => ({ ...prev, name: '' }));
      return;
    }

    setUsernameStatus('checking');
    const existingAccount = await getAccountByName(trimmed);
    setUsernameStatus(existingAccount ? 'taken' : 'available');
    if (existingAccount) {
      setErrors(prev => ({ ...prev, name: 'This username already exists. Please choose another name.' }));
    } else {
      setErrors(prev => ({ ...prev, name: '' }));
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleNext();
  };

  const handleSignIn = async () => {
    const enteredName = sanitize(signinName, 80).toLowerCase();

    if (!enteredName) {
      setSigninError('Enter your name to continue.');
      return;
    }

    if (!signinPin || signinPin.length !== 4) {
      setSigninError('Enter your 4-digit PIN.');
      return;
    }

    const account = await getAccountByName(signinName);
    const storedHash = account?.pinHash || localStorage.getItem('athlete_pin');
    const storedName = account?.name || localStorage.getItem('athlete_name');

    if (!storedName || !storedHash) {
      setSigninError('No saved profile found yet. Create a new account first.');
      return;
    }

    if (enteredName !== sanitize(storedName, 80).toLowerCase()) {
      setSigninError('That name does not match the saved profile.');
      return;
    }

    const enteredHash = await hashPin(signinPin);
    if (enteredHash === storedHash) {
      if (account) {
        localStorage.setItem('athlete_name', account.name);
        localStorage.setItem('athlete_age', account.age);
        localStorage.setItem('athlete_gender', account.gender);
        localStorage.setItem('athlete_height', account.height);
        localStorage.setItem('athlete_weight', account.weight);
        localStorage.setItem('athlete_goal', account.goal);
      }
      localStorage.setItem('athlete_onboarded', 'true');
      localStorage.setItem('athlete_pin', storedHash);
      localStorage.setItem('athlete_account_id', account.id);
      onComplete();
    } else {
      setSigninError('Incorrect PIN. Please try again.');
    }
  };

  const handleRecoverPassword = async () => {
    const enteredName = sanitize(recoveryName, 80).toLowerCase();
    const enteredWord = recoveryAnswer.trim().toLowerCase();

    if (!enteredName) {
      setRecoveryError('Enter the name on your account.');
      return;
    }

    if (!enteredWord) {
      setRecoveryError('Enter your recovery word.');
      return;
    }

    if (!newPin || newPin.length !== 4) {
      setRecoveryError('Choose a new 4-digit PIN.');
      return;
    }

    if (newPin !== confirmNewPin) {
      setRecoveryError('New PINs do not match.');
      return;
    }

    const account = await getAccountByName(recoveryName);
    if (!account) {
      setRecoveryError('No account was found with that name.');
      return;
    }

    if (account.recoveryWord !== enteredWord) {
      setRecoveryError('That recovery word does not match.');
      return;
    }

    const updatedHash = await hashPin(newPin);
    await updateAccountPin(account.name, updatedHash);
    localStorage.setItem('athlete_name', account.name);
    localStorage.setItem('athlete_pin', updatedHash);
    localStorage.setItem('athlete_onboarded', 'true');
    localStorage.setItem('athlete_account_id', account.id);
    setRecoverySuccess('PIN reset successfully. You can now sign in.');
    setAuthMode('signin');
    setRecoveryError('');
    setRecoveryName('');
    setRecoveryAnswer('');
    setNewPin('');
    setConfirmNewPin('');
  };

  const bmi =
    height && weight
      ? (parseFloat(weight) / Math.pow(parseFloat(height) / 100, 2)).toFixed(1)
      : null;

  const goals = [
    'Build Muscle / Biomechanical Torque',
    'Lose Fat / Metabolic Optimization',
    'Improve Endurance / Cardio Output',
    'Athletic Performance / Sports',
    'Maintain Weight / Recomposition',
    'Flexibility & Mobility',
  ];

  const inputCls =
    'w-full bg-[#0d0d0d] border border-[#222] rounded-lg px-4 py-3 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-[#50C878] focus:shadow-[0_0_12px_rgba(80,200,120,0.2)] transition-all duration-300';

  const labelCls = 'block text-[10px] font-mono text-[#50C878] uppercase tracking-widest mb-2';

  return (
    <div
      id="login_page"
      className="min-h-screen bg-[#000000] flex items-center justify-center p-4 relative overflow-hidden"
    >
      {/* Ambient glow bg */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(80,200,120,0.07) 0%, rgba(57,255,20,0.03) 50%, transparent 70%)',
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-[400px] h-[400px]"
          style={{
            background:
              'radial-gradient(circle, rgba(57,255,20,0.04) 0%, transparent 70%)',
          }}
        />
        {/* Grid lines */}
        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              'linear-gradient(#50C878 1px, transparent 1px), linear-gradient(90deg, #50C878 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className="relative w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#50C878]/10 border border-[#50C878]/30 shadow-[0_0_30px_rgba(80,200,120,0.2)] mb-4">
            <BicepsFlexed className="w-7 h-7 text-[#50C878]" />
          </div>
          <h1 className="text-2xl font-extrabold text-white font-mono tracking-wider">
            FIT BRO <span className="text-[#50C878]">AI</span>
          </h1>
          <p className="text-[11px] text-zinc-500 font-mono tracking-widest uppercase mt-1">
            Biological Architecture Initialization
          </p>
        </div>

        {/* Card */}
        <div className="bg-[#080808] border border-[#1a1a1a] rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] overflow-hidden">
          {authMode === 'signup' && (
            <div className="h-[2px] bg-[#111]">
              <div
                className="h-full bg-gradient-to-r from-[#50C878] to-[#39FF14] transition-all duration-500"
                style={{ width: `${(step / totalSteps) * 100}%` }}
              />
            </div>
          )}

          <div className="p-8">
            <div className="flex rounded-lg border border-[#1a1a1a] bg-[#0d0d0d] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setErrors({});
                  setSigninError('');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
                  authMode === 'signup' ? 'bg-[#50C878] text-black shadow-[0_0_12px_rgba(80,200,120,0.2)]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setErrors({});
                  setSigninError('');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
                  authMode === 'signin' ? 'bg-[#50C878] text-black shadow-[0_0_12px_rgba(80,200,120,0.2)]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Log In
              </button>
            </div>

            {authMode === 'signin' ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Welcome Back</h2>
                  <p className="text-xs text-zinc-500">Access your existing profile with your name and PIN.</p>
                </div>

                <div>
                  <label className={labelCls}>FULL NAME</label>
                  <input
                    type="text"
                    value={signinName}
                    onChange={(e) => {
                      setSigninName(e.target.value);
                      setSigninError('');
                    }}
                    className={inputCls}
                    placeholder="Enter your name"
                  />
                </div>

                <div>
                  <label className={labelCls}>4-DIGIT PIN</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={signinPin}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setSigninPin(digits);
                      setSigninError('');
                    }}
                    className={inputCls}
                    placeholder="Enter PIN"
                  />
                </div>

                {signinError && (
                  <p className="text-red-400 text-[11px] font-mono">{signinError}</p>
                )}

                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full flex items-center justify-center space-x-2 py-3.5 px-6 rounded-lg bg-[#50C878] hover:bg-[#39FF14] text-black font-bold text-sm font-mono tracking-wider transition-all duration-300 shadow-[0_0_20px_rgba(80,200,120,0.3)] hover:shadow-[0_0_30px_rgba(57,255,20,0.45)] cursor-pointer"
                >
                  <span>ACCESS ACCOUNT</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('recover');
                    setRecoveryError('');
                    setRecoverySuccess('');
                  }}
                  className="w-full text-center text-[11px] font-mono text-zinc-500 hover:text-[#50C878] transition-colors"
                >
                  Forgot your PIN?
                </button>
              </div>
            ) : authMode === 'recover' ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Recover Access</h2>
                  <p className="text-xs text-zinc-500">Enter your account name, recovery word, and choose a new PIN.</p>
                </div>

                <div>
                  <label className={labelCls}>FULL NAME</label>
                  <input
                    type="text"
                    value={recoveryName}
                    onChange={(e) => {
                      setRecoveryName(e.target.value);
                      setRecoveryError('');
                      setRecoverySuccess('');
                    }}
                    className={inputCls}
                    placeholder="Enter your name"
                  />
                </div>

                <div>
                  <label className={labelCls}>RECOVERY WORD / EMAIL</label>
                  <input
                    type="text"
                    value={recoveryAnswer}
                    onChange={(e) => {
                      setRecoveryAnswer(e.target.value);
                      setRecoveryError('');
                      setRecoverySuccess('');
                    }}
                    className={inputCls}
                    placeholder="Enter the recovery word or email you chose earlier"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>NEW PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      value={newPin}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setNewPin(digits);
                        setRecoveryError('');
                      }}
                      className={inputCls}
                      placeholder="1234"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>CONFIRM PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={4}
                      value={confirmNewPin}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setConfirmNewPin(digits);
                        setRecoveryError('');
                      }}
                      className={inputCls}
                      placeholder="1234"
                    />
                  </div>
                </div>

                {recoveryError && (
                  <p className="text-red-400 text-[11px] font-mono">{recoveryError}</p>
                )}
                {recoverySuccess && (
                  <p className="text-[#50C878] text-[11px] font-mono">{recoverySuccess}</p>
                )}

                <button
                  type="button"
                  onClick={handleRecoverPassword}
                  disabled={!isRecoveryFormValid}
                  className="w-full flex items-center justify-center space-x-2 py-3.5 px-6 rounded-lg bg-[#50C878] hover:bg-[#39FF14] text-black font-bold text-sm font-mono tracking-wider transition-all duration-300 shadow-[0_0_20px_rgba(80,200,120,0.3)] hover:shadow-[0_0_30px_rgba(57,255,20,0.45)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#50C878]"
                >
                  <span>RESET PIN</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
              {/* Step indicator */}
              <div className="flex items-center justify-between mb-6">
              <div className="flex space-x-1.5">
                {Array.from({ length: totalSteps }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      i < step ? 'bg-[#50C878]' : 'bg-[#1a1a1a]'
                    } ${i === step - 1 ? 'w-6' : 'w-3'}`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">
                STEP {step} / {totalSteps}
              </span>
            </div>

            {/* Animated step content */}
            <div
              style={{
                opacity: isAnimatingOut ? 0 : 1,
                transform: isAnimatingOut ? 'translateY(-8px)' : 'translateY(0)',
                transition: 'opacity 0.2s ease, transform 0.2s ease',
              }}
            >
              {/* ── STEP 1: Identity ── */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">Identity Profile</h2>
                    <p className="text-xs text-zinc-500">Who are you, athlete? Let's initialize your profile.</p>
                  </div>

                  <div>
                    <label className={labelCls} htmlFor="login_name">Athlete Name</label>
                    <input
                      id="login_name"
                      type="text"
                      value={name}
                      onChange={e => {
                        const cleaned = e.target.value.replace(/[^A-Za-z\s.'-]/g, '');
                        setName(cleaned);
                        void handleUsernameCheck(cleaned);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder="E.g. John Doe"
                      className={inputCls}
                      autoFocus
                    />
                    {usernameStatus === 'checking' && (
                      <p className="text-zinc-500 text-[10px] font-mono mt-1.5">Checking availability...</p>
                    )}
                    {usernameStatus === 'available' && (
                      <p className="text-[#50C878] text-[10px] font-mono mt-1.5">Username available</p>
                    )}
                    {usernameStatus === 'taken' && (
                      <p className="text-red-400 text-[10px] font-mono mt-1.5">Username already taken</p>
                    )}
                    {errors.name && (
                      <p className="text-red-400 text-[10px] font-mono mt-1.5">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelCls} htmlFor="login_age">Age (Years)</label>
                    <input
                      id="login_age"
                      type="number"
                      value={age}
                      onChange={e => setAge(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="E.g. 28"
                      min="10"
                      max="100"
                      className={inputCls}
                    />
                    {errors.age && (
                      <p className="text-red-400 text-[10px] font-mono mt-1.5">{errors.age}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelCls} htmlFor="login_gender">Gender / Physiology</label>
                    <select
                      id="login_gender"
                      value={gender}
                      onChange={e => setGender(e.target.value)}
                      className={inputCls + ' cursor-pointer'}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Other">Prefer not to say</option>
                    </select>
                  </div>
                </div>
              )}

              {/* ── STEP 2: Biometrics ── */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">Biometric Data</h2>
                    <p className="text-xs text-zinc-500">Calibrate your physical parameters for precision analysis.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls} htmlFor="login_height">Height (cm)</label>
                      <input
                        id="login_height"
                        type="number"
                        value={height}
                        onChange={e => setHeight(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="E.g. 182"
                        min="100"
                        max="250"
                        className={inputCls}
                        autoFocus
                      />
                      {errors.height && (
                        <p className="text-red-400 text-[10px] font-mono mt-1.5">{errors.height}</p>
                      )}
                    </div>

                    <div>
                      <label className={labelCls} htmlFor="login_weight">Weight (kg)</label>
                      <input
                        id="login_weight"
                        type="number"
                        value={weight}
                        onChange={e => setWeight(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="E.g. 84"
                        min="30"
                        max="300"
                        className={inputCls}
                      />
                      {errors.weight && (
                        <p className="text-red-400 text-[10px] font-mono mt-1.5">{errors.weight}</p>
                      )}
                    </div>
                  </div>

                  {/* Live BMI preview */}
                  {bmi && (
                    <div className="p-3 rounded-lg bg-[#0d0d0d] border border-[#1a1a1a] flex items-center space-x-3">
                      <div className="w-8 h-8 rounded bg-[#50C878]/10 border border-[#50C878]/30 flex items-center justify-center flex-shrink-0">
                        <Scale className="w-4 h-4 text-[#50C878]" />
                      </div>
                      <div>
                        <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">Live BMI Estimate</p>
                        <p className="text-sm font-bold text-[#39FF14] font-mono">
                          {bmi} kg/m²
                          <span className="text-zinc-500 text-[10px] font-normal ml-2">
                            {parseFloat(bmi) < 18.5
                              ? '— Underweight'
                              : parseFloat(bmi) < 25
                              ? '— Healthy Range'
                              : parseFloat(bmi) < 30
                              ? '— Overweight'
                              : '— Obese'}
                          </span>
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── STEP 3: Objective ── */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">Mission Objective</h2>
                    <p className="text-xs text-zinc-500">Define your primary fitness directive. Your AI agents will optimize for this.</p>
                  </div>

                  <div className="space-y-2">
                    {goals.map(g => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGoal(g)}
                        className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-all duration-200 cursor-pointer flex items-center space-x-3 ${
                          goal === g
                            ? 'bg-[#50C878]/10 border-[#50C878]/50 text-[#50C878] shadow-[0_0_12px_rgba(80,200,120,0.1)]'
                            : 'bg-[#0d0d0d] border-[#1a1a1a] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors ${
                          goal === g ? 'border-[#50C878]' : 'border-zinc-700'
                        }`}>
                          {goal === g && (
                            <div className="w-2 h-2 rounded-full bg-[#50C878]" />
                          )}
                        </div>
                        <span>{g}</span>
                      </button>
                    ))}
                  </div>

                  {/* Custom objective override */}
                  <div>
                    <label className={labelCls} htmlFor="login_goal_custom">Or type a custom objective</label>
                    <input
                      id="login_goal_custom"
                      type="text"
                      value={goals.includes(goal) ? '' : goal}
                      onChange={e => setGoal(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="E.g. Increase vertical jump by 10cm"
                      className={inputCls}
                    />
                  </div>
                  {errors.goal && (
                    <p className="text-red-400 text-[10px] font-mono">{errors.goal}</p>
                  )}

                </div>
              )}

              {/* ── STEP 4: PIN Setup ── */}
              {step === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-white mb-1">Security PIN</h2>
                    <p className="text-xs text-zinc-500">
                      {pinPhase === 'set'
                        ? 'Create a 4-digit PIN to protect your profile.'
                        : 'Confirm your PIN to complete setup.'}
                    </p>
                  </div>

                  {/* Phase label */}
                  <div className="flex items-center space-x-2">
                    <ShieldCheck className={`w-4 h-4 ${pinPhase === 'set' ? 'text-zinc-600' : 'text-[#50C878]'}`} />
                    <span className={`text-[10px] font-mono uppercase tracking-widest ${
                      pinPhase === 'set' ? 'text-zinc-500' : 'text-[#50C878]'
                    }`}>
                      {pinPhase === 'set' ? 'Set PIN' : 'Confirm PIN'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <label className={labelCls} htmlFor="recovery_word">RECOVERY WORD / EMAIL</label>
                    <input
                      id="recovery_word"
                      type="text"
                      value={recoveryWord}
                      onChange={e => {
                        const value = e.target.value;
                        setRecoveryWord(value);
                        setRecoveryWordLabel(value);
                        setErrors(prev => ({ ...prev, recoveryWord: '' }));
                      }}
                      placeholder="e.g. thunder or your email"
                      className={inputCls}
                    />
                    <p className="text-[10px] text-zinc-600 font-mono">This will be required later if you forget your PIN.</p>
                    {errors.recoveryWord && (
                      <p className="text-red-400 text-[10px] font-mono mt-1.5">{errors.recoveryWord}</p>
                    )}
                  </div>

                  {/* PIN dots */}
                  <div className="flex justify-center space-x-4 py-2">
                    {Array.from({ length: 4 }).map((_, i) => {
                      const current = pinPhase === 'set' ? pin : confirmPin;
                      return (
                        <div
                          key={i}
                          className={`w-5 h-5 rounded-full border-2 transition-all duration-150 ${
                            i < current.length
                              ? 'bg-[#50C878] border-[#50C878] scale-110'
                              : 'bg-transparent border-zinc-700'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Status */}
                  {errors.pin ? (
                    <p className="text-red-400 text-[11px] font-mono text-center">{errors.pin}</p>
                  ) : pinPhase === 'confirm' ? (
                    <p className="text-[#50C878] text-[11px] font-mono text-center">Re-enter your PIN to confirm it.</p>
                  ) : null}

                  {/* Numpad */}
                  <div className="grid grid-cols-3 gap-3">
                    {['1','2','3','4','5','6','7','8','9','','0','DEL'].map((key, idx) => {
                      if (key === '') return <div key={idx} />;
                      if (key === 'DEL') {
                        return (
                          <button
                            key={idx}
                            id="setup_pin_delete_btn"
                            type="button"
                            onClick={handlePinDelete}
                            className="h-12 rounded-xl bg-[#0d0d0d] border border-[#1a1a1a] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-900 hover:border-zinc-700 transition-all duration-150 cursor-pointer"
                          >
                            <Delete className="w-4 h-4" />
                          </button>
                        );
                      }
                      return (
                        <button
                          key={idx}
                          id={`setup_pin_key_${key}`}
                          type="button"
                          onClick={() => handlePinDigit(key)}
                          className="h-12 rounded-xl bg-[#0d0d0d] border border-[#1a1a1a] text-white text-base font-bold font-mono hover:bg-[#50C878]/10 hover:border-[#50C878]/40 hover:text-[#50C878] active:scale-95 transition-all duration-150 cursor-pointer"
                        >
                          {key}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    {step > 1 && (
                      <button
                        type="button"
                        onClick={handlePrevious}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1a1a1a] bg-[#0d0d0d] px-3 py-2 text-[11px] font-mono uppercase tracking-wider text-zinc-300 transition-all duration-200 hover:border-zinc-700 hover:text-white"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handlePinComplete()}
                      disabled={pinPhase === 'set' ? pin.length !== 4 : confirmPin.length !== 4}
                      className="ml-auto inline-flex items-center justify-center rounded-lg bg-[#50C878] px-3 py-2 text-[11px] font-mono uppercase tracking-wider text-black transition-all duration-200 hover:bg-[#39FF14] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Done
                    </button>
                  </div>

                  <p className="text-[10px] text-zinc-600 font-mono text-center">
                    PIN is hashed with SHA-256 before storage
                  </p>
                </div>
              )}
            </div>

            {/* CTA Buttons — hidden on step 4 (PIN handled by numpad) */}
            {step < 4 && (
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={handlePrevious}
                    className="w-full sm:w-auto flex items-center justify-center space-x-2 py-3.5 px-6 rounded-lg border border-[#1a1a1a] bg-[#0d0d0d] text-zinc-300 font-bold text-sm font-mono tracking-wider transition-all duration-300 hover:border-zinc-700 hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>PREVIOUS</span>
                  </button>
                )}
                <button
                  id="login_next_btn"
                  type="button"
                  onClick={handleNext}
                  className="w-full flex items-center justify-center space-x-2 py-3.5 px-6 rounded-lg bg-[#50C878] hover:bg-[#39FF14] text-black font-bold text-sm font-mono tracking-wider transition-all duration-300 shadow-[0_0_20px_rgba(80,200,120,0.3)] hover:shadow-[0_0_30px_rgba(57,255,20,0.45)] cursor-pointer"
                >
                  {step < totalSteps - 1 ? (
                    <>
                      <span>NEXT PHASE</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      <span>SET SECURITY PIN</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Hint */}
            <p className="text-center text-[10px] text-zinc-600 font-mono mt-3">
              {step === 4 ? 'PIN protects your profile from unauthorized access' : 'Press Enter or click to continue'}
            </p>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[10px] text-zinc-700 font-mono mt-6 tracking-wider">
          FIT BRO AI · PREMIUM ATHLETE PLATFORM · v3.0
        </p>
      </div>
    </div>
  );
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatSession {
  id: string;
  title: string;
  agentId: 'fit_bro' | 'gym_bro' | 'mr_cook';
  messages: Message[];
  createdDate: Date;
}

interface Agent {
  id: 'fit_bro' | 'gym_bro' | 'mr_cook';
  name: string;
  title: string;
  description: string;
  systemPrompt: string;
  avatarIcon: React.ReactNode;
  suggestedQueries: { label: string; text: string; sub: string; icon: React.ReactNode }[];
}

// ─────────────────────────────────────────────
// SECURITY HELPERS
// ─────────────────────────────────────────────

/** SHA-256 hash of a string via the Web Crypto API */
async function hashPin(pin: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Sanitize text on the frontend: strip tags, trim, limit length */
function sanitize(value: string, maxLen = 200): string {
  return value.replace(/<[^>]*>/g, '').replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

// ─────────────────────────────────────────────
// PIN LOCK SCREEN
// ─────────────────────────────────────────────
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

function PinLock({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [shake, setShake] = useState(false);
  const athleteName = localStorage.getItem('athlete_name') || 'Athlete';

  // Lockout countdown
  useEffect(() => {
    if (!lockedUntil) return;
    const tick = () => {
      const left = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (left <= 0) {
        setLockedUntil(null);
        setAttempts(0);
        setSecondsLeft(0);
      } else {
        setSecondsLeft(left);
      }
    };
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  const handlePinChange = useCallback((value: string) => {
    if (lockedUntil) return;

    const digits = value.replace(/\D/g, '').slice(0, 4);
    setPin(digits);
    setError('');

    if (digits.length === 4) {
      setTimeout(async () => {
        const storedHash = localStorage.getItem('athlete_pin');
        const enteredHash = await hashPin(digits);
        if (enteredHash === storedHash) {
          onUnlock();
        } else {
          const newAttempts = attempts + 1;
          setAttempts(newAttempts);
          setPin('');
          triggerShake();
          if (newAttempts >= MAX_ATTEMPTS) {
            setLockedUntil(Date.now() + LOCKOUT_SECONDS * 1000);
            setError(`Too many failed attempts. Locked for ${LOCKOUT_SECONDS}s.`);
          } else {
            setError(`Incorrect PIN. ${MAX_ATTEMPTS - newAttempts} attempt${MAX_ATTEMPTS - newAttempts === 1 ? '' : 's'} remaining.`);
          }
        }
      }, 120);
    }
  }, [attempts, lockedUntil, onUnlock]);

  const isLocked = !!lockedUntil;

  return (
    <div
      id="pin_lock_screen"
      className="min-h-screen bg-[#000000] flex items-center justify-center p-4 relative overflow-hidden"
    >
      {/* Ambient background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(80,200,120,0.06) 0%, transparent 70%)' }} />
        <div className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: 'linear-gradient(#50C878 1px, transparent 1px), linear-gradient(90deg, #50C878 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }} />
      </div>

      <div className="relative w-full max-w-xs text-center">
        {/* Lock icon + brand */}
        <div className="mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-[#50C878]/10 border border-[#50C878]/30 shadow-[0_0_25px_rgba(80,200,120,0.2)] mb-4">
            <Lock className="w-7 h-7 text-[#50C878]" />
          </div>
          <h1 className="text-xl font-extrabold text-white font-mono tracking-wider">
            FIT BRO <span className="text-[#50C878]">AI</span>
          </h1>
          <p className="text-xs text-zinc-500 font-mono mt-1">
            Welcome back, <span className="text-zinc-300">{athleteName}</span>
          </p>
        </div>

        {/* PIN dots */}
        <div
          className={`flex justify-center space-x-4 mb-3 ${
            shake ? 'animate-[shake_0.5s_ease-in-out]' : ''
          }`}
          style={shake ? { animation: 'shake 0.5s ease-in-out' } : {}}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                i < pin.length
                  ? 'bg-[#50C878] border-[#50C878] scale-110'
                  : 'bg-transparent border-zinc-700'
              } ${isLocked ? 'border-red-500/50' : ''}`}
            />
          ))}
        </div>

        {/* Error / lockout message */}
        <div className="h-8 flex items-center justify-center mb-4">
          {isLocked ? (
            <p className="text-red-400 text-xs font-mono animate-pulse">
              🔒 Locked — {secondsLeft}s remaining
            </p>
          ) : error ? (
            <p className="text-red-400 text-[11px] font-mono">{error}</p>
          ) : (
            <p className="text-zinc-600 text-[11px] font-mono">Enter your 4-digit PIN</p>
          )}
        </div>

        <div className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={pin}
            onChange={(e) => handlePinChange(e.target.value)}
            disabled={isLocked}
            placeholder="Enter PIN"
            className="w-full rounded-xl border border-[#1a1a1a] bg-[#0d0d0d] px-4 py-3 text-center text-lg font-mono text-white placeholder-zinc-600 focus:outline-none focus:border-[#50C878] focus:shadow-[0_0_12px_rgba(80,200,120,0.2)] transition-all duration-300"
          />
          <p className="text-[10px] text-zinc-600 font-mono text-center">Use your 4-digit PIN to continue</p>
        </div>

        <p className="text-[10px] text-zinc-700 font-mono mt-6 tracking-wider">
          FIT BRO AI · SECURE ACCESS · v3.0
        </p>
      </div>

      {/* Shake keyframe */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
      `}</style>
    </div>
  );
}

// ── Top-level router: gates access to MainApp behind LoginPage / PinLock ──
export default function App() {
  const [isOnboarded, setIsOnboarded] = useState<boolean>(
    () => !!localStorage.getItem('athlete_onboarded') && !!localStorage.getItem('athlete_name')
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);

  // Not onboarded yet → show registration flow
  if (!isOnboarded) {
    return <LoginPage onComplete={() => {
      setIsOnboarded(true);
      setIsUnlocked(true);
    }} />;
  }

  // Onboarded + has PIN + not yet unlocked this session → show PIN lock
  const hasPin = !!localStorage.getItem('athlete_pin');
  if (hasPin && !isUnlocked) {
    return <PinLock onUnlock={() => setIsUnlocked(true)} />;
  }

  // All clear → show main app
  return <MainApp />;
}

function sanitizeStorageKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'guest';
}

function getChatSessionsStorageKey(userName?: string | null): string {
  const accountId = localStorage.getItem('athlete_account_id');
  const normalizedId = sanitizeStorageKey(accountId || userName || localStorage.getItem('athlete_name') || '');
  return normalizedId ? `fitbro_chat_sessions_${normalizedId}` : 'fitbro_chat_sessions_guest';
}

function readStoredSessions(savedSessions: string | null): ChatSession[] {
  if (!savedSessions) return [];

  try {
    const parsed = JSON.parse(savedSessions);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((session: ChatSession) => ({
      ...session,
      createdDate: new Date(session.createdDate),
      messages: session.messages.map((message: Message) => ({
        ...message,
        timestamp: new Date(message.timestamp)
      }))
    }));
  } catch {
    return [];
  }
}

async function loadRemoteSessions(accountName: string): Promise<ChatSession[]> {
  try {
    const response = await fetch(`/api/chat-sessions?account=${encodeURIComponent(accountName)}`);
    const data = await response.json().catch(() => []);
    if (!response.ok) throw new Error('Unable to load chat sessions');
    return readStoredSessions(JSON.stringify(data));
  } catch {
    return [];
  }
}

async function saveRemoteSessions(accountName: string, sessions: ChatSession[]): Promise<void> {
  try {
    await fetch('/api/chat-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountName, sessions }),
    });
  } catch {
    // Ignore remote save failures and keep local fallback.
  }
}

function MainApp() {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);

  // Settings state variables (with standard local storage persistence)
  const [athleteName, setAthleteName] = useState(() => localStorage.getItem('athlete_name') || 'John Doe');
  const [athleteAge, setAthleteAge] = useState(() => localStorage.getItem('athlete_age') || '28');
  const [athleteHeight, setAthleteHeight] = useState(() => localStorage.getItem('athlete_height') || '182');
  const [athleteWeight, setAthleteWeight] = useState(() => localStorage.getItem('athlete_weight') || '84');
  const [athleteGender, setAthleteGender] = useState(() => localStorage.getItem('athlete_gender') || 'Male');
  const [athleteGoal, setAthleteGoal] = useState(() => localStorage.getItem('athlete_goal') || 'Build Muscle / Biomechanical Torque');

  // Modal open state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Temporary form states for settings
  const [tempName, setTempName] = useState(athleteName);
  const [tempGender, setTempGender] = useState(athleteGender);
  const [tempAge, setTempAge] = useState(athleteAge);
  const [tempWeight, setTempWeight] = useState(athleteWeight);
  const [tempHeight, setTempHeight] = useState(athleteHeight);
  const [tempGoal, setTempGoal] = useState(athleteGoal);

  // Sync temp states when settings opens
  const openSettings = () => {
    setTempName(athleteName);
    setTempGender(athleteGender);
    setTempAge(athleteAge);
    setTempWeight(athleteWeight);
    setTempHeight(athleteHeight);
    setTempGoal(athleteGoal);
    setIsSettingsOpen(true);
  };

  const handleSaveSettings = () => {
    setAthleteName(tempName);
    setAthleteGender(tempGender);
    setAthleteAge(tempAge);
    setAthleteWeight(tempWeight);
    setAthleteHeight(tempHeight);
    setAthleteGoal(tempGoal);
    
    // Save to localStorage
    localStorage.setItem('athlete_name', tempName);
    localStorage.setItem('athlete_gender', tempGender);
    localStorage.setItem('athlete_age', tempAge);
    localStorage.setItem('athlete_weight', tempWeight);
    localStorage.setItem('athlete_height', tempHeight);
    localStorage.setItem('athlete_goal', tempGoal);
    
    setIsSettingsOpen(false);
  };

  const handleLogout = () => {
    const storageKeys = [
      'athlete_name',
      'athlete_age',
      'athlete_gender',
      'athlete_height',
      'athlete_weight',
      'athlete_goal',
      'athlete_onboarded',
      'athlete_pin',
    ];

    storageKeys.forEach((key) => localStorage.removeItem(key));
    setIsSettingsOpen(false);
    window.location.reload();
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (name[0] || 'JD').toUpperCase();
  };
  
  // Current selected Agent state
  const [currentAgentId, setCurrentAgentId] = useState<'fit_bro' | 'gym_bro' | 'mr_cook'>('fit_bro');
  
  // Chat list / history
  const [sessions, setSessions] = useState<ChatSession[]>([]);

  useEffect(() => {
    const accountName = localStorage.getItem('athlete_name') || '';
    const storageKey = getChatSessionsStorageKey(localStorage.getItem('athlete_account_id') || accountName);
    const legacyKey = 'fitbro_chat_sessions';
    const savedSessions = localStorage.getItem(storageKey) || localStorage.getItem(legacyKey);

    const restoreSessions = async () => {
      const remoteSessions = await loadRemoteSessions(accountName);
      if (remoteSessions.length > 0) {
        setSessions(remoteSessions);
        return;
      }

      const parsed = readStoredSessions(savedSessions);
      if (parsed.length > 0) {
        setSessions(parsed);
        localStorage.setItem(storageKey, JSON.stringify(parsed));
        void saveRemoteSessions(accountName, parsed);
        return;
      }

      setSessions([]);
    };

    void restoreSessions();
  }, [athleteName]);

  useEffect(() => {
    const accountName = localStorage.getItem('athlete_name') || '';
    if (!accountName) return;
    void saveRemoteSessions(accountName, sessions);
  }, [sessions, athleteName]);

  // Current active chat session ID (null means we are in a fresh/unnamed new chat in the main view)
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  
  // Input text for chat
  const [inputText, setInputText] = useState('');
  
  // Chat stream loading state
  const [isLoading, setIsLoading] = useState(false);

  // Chat window scroll ref
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Define our 3 AI Agents
  const agents: Record<'fit_bro' | 'gym_bro' | 'mr_cook', Agent> = {
    fit_bro: {
      id: 'fit_bro',
      name: 'Fit Bro',
      title: 'YOUR VIRTUAL GYM BRO',
      description: 'Fit Bro AI is initialized. How can we optimize your biological architecture today?',
      systemPrompt: 'You are Fit Bro, an authoritative, futuristic, intense AI Gym Bro and physical optimization architect...',
      avatarIcon: <BicepsFlexed className="w-5 h-5 text-[#50C878]" />,
      suggestedQueries: [
        { label: 'Quick Warmup', text: 'Analyze and provide a 5-min dynamic warm up for total body engagement.', sub: '5-min dynamic flow', icon: <Flame className="w-5 h-5 text-[#50C878]" /> },
        { label: 'Macro Scan', text: 'Outline the optimized carbohydrate and protein ratio for post-exercise recovery.', sub: 'Analyze meal macro ratios', icon: <Utensils className="w-5 h-5 text-[#50C878]" /> },
        { label: 'PR Analysis', text: 'Formulate a loading protocol to break a bench press plate plateau.', sub: 'Track progression targets', icon: <TrendingUp className="w-5 h-5 text-[#50C878]" /> }
      ]
    },
    gym_bro: {
      id: 'gym_bro',
      name: 'Gym Bro',
      title: 'YOUR AM PEDAL-TO-THE-METAL DUDE',
      description: 'YEAH BUDDY! Gym Bro in the house! What iron are we slamming into orbit today?',
      systemPrompt: 'You are Gym Bro, a loud, hyped workout partner...',
      avatarIcon: <Dumbbell className="w-5 h-5 text-[#39FF14]" />,
      suggestedQueries: [
        { label: 'Beast Mode HIIT', text: 'Give me a crazy 10 minute fat melter HIIT workout right now! Keep the hype high!', sub: '10-min high intensity blast', icon: <Flame className="w-5 h-5 text-[#39FF14]" /> },
        { label: 'Cheat Meal Savior', text: 'How do I recover my gains after eating a whole box of pizza last night?', sub: 'Gains recovery plan', icon: <Utensils className="w-5 h-5 text-[#39FF14]" /> },
        { label: 'Iron Therapy', text: 'I feel tired. Hype me up to hit the gym for heavy deadlifts!', sub: 'Get fired up to lift heavy', icon: <TrendingUp className="w-5 h-5 text-[#39FF14]" /> }
      ]
    },
    mr_cook: {
      id: 'mr_cook',
      name: 'Mr. Cook',
      title: 'HIGH-PERFORMANCE NUTRITION',
      description: 'Welcome to the culinary lab. Let\'s synthesize a precise fuel structure for active muscle recovery.',
      systemPrompt: 'You are Mr. Cook, a culinary specialist...',
      avatarIcon: <ChefHat className="w-5 h-5 text-amber-400" />,
      suggestedQueries: [
        { label: 'Anabolic Breakfast', text: 'Synthesize a high-protein breakfast recipe under 500 calories with prep instructions.', sub: 'Clean breakfast macros', icon: <Utensils className="w-5 h-5 text-amber-400" /> },
        { label: 'Carb Loading', text: 'Determine the optimal complex carbs intake 4 hours prior to a marathon run.', sub: 'Endurance fueling specs', icon: <Scale className="w-5 h-5 text-amber-400" /> },
        { label: 'Instant Fuel Snacking', text: 'List three 5-minute pre-workout snacks that do not spike insulin.', sub: 'Sustained energy release', icon: <Flame className="w-5 h-5 text-amber-400" /> }
      ]
    }
  };

  const activeAgent = agents[currentAgentId];

  // Auto-scroll when messages update
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, activeSessionId, isLoading]);

  // Find active chat messages
  const activeSession = sessions.find(s => s.id === activeSessionId);
  const currentMessages = activeSession ? activeSession.messages : [];

  // Start a new chat
  const handleNewChat = () => {
    setActiveSessionId(null);
    setInputText('');
  };

  // Switch to a previous chat in the history
  const handleSelectSession = (sessionId: string) => {
    const sess = sessions.find(s => s.id === sessionId);
    if (sess) {
      setActiveSessionId(sessionId);
      setCurrentAgentId(sess.agentId);
    }
  };

  // Delete a chat from the history
  const handleDeleteSession = (sessionId: string) => {
    setSessions(prev => prev.filter(s => s.id !== sessionId));
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
  };

  // Switch between agents
  const handleAgentChange = (agentId: 'fit_bro' | 'gym_bro' | 'mr_cook') => {
    setCurrentAgentId(agentId);
    // If we have an active session, let's keep it but if it has a different agent, 
    // maybe we start a fresh chat or let the user query that agent in a new chat.
    // For a great experience, if they click a different agent we start a new chat with that agent,
    // OR we update the current session's agent. Let's start a fresh chat with the selected agent!
    setActiveSessionId(null);
  };

  // Submit chat query
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    setInputText('');
    setIsLoading(true);

    let currentSessionToUse = activeSession;

    // If there is no active session, create a new one!
    if (!currentSessionToUse) {
      const truncatedTitle = text.length > 25 ? text.substring(0, 25) + '...' : text;
      const newSessId = 'chat-' + Date.now();
      const newSession: ChatSession = {
        id: newSessId,
        title: truncatedTitle,
        agentId: currentAgentId,
        messages: [
          {
            id: 'u-' + Date.now(),
            role: 'user',
            content: text,
            timestamp: new Date()
          }
        ],
        createdDate: new Date()
      };
      setSessions(prev => [newSession, ...prev]);
      setActiveSessionId(newSessId);
      currentSessionToUse = newSession;
    } else {
      // Append user message to existing session
      const userMsg: Message = {
        id: 'u-' + Date.now(),
        role: 'user',
        content: text,
        timestamp: new Date()
      };
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionToUse!.id) {
          return {
            ...s,
            messages: [...s.messages, userMsg]
          };
        }
        return s;
      }));
    }

    try {
      // Get updated full set of messages for context
      const fullMessages = currentSessionToUse 
        ? [...currentSessionToUse.messages, { id: 'temp', role: 'user' as const, content: text, timestamp: new Date() }]
        : [{ id: 'temp', role: 'user' as const, content: text, timestamp: new Date() }];

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          agent: currentAgentId,
          sessionId: currentSessionToUse.id,
          messages: fullMessages.map(m => ({
            role: m.role,
            content: m.content
          })),
          userProfile: {
            name: athleteName,
            gender: athleteGender,
            age: athleteAge,
            weight: athleteWeight,
            height: athleteHeight,
            goal: athleteGoal
          }
        })
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `API request failed (${response.status})`);
      }

      const data = await response.json();
      const aiReply = data.text || "No response generated.";

      const assistantMsg: Message = {
        id: 'ai-' + Date.now(),
        role: 'assistant',
        content: aiReply,
        timestamp: new Date()
      };

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionToUse!.id) {
          return {
            ...s,
            messages: [...s.messages, assistantMsg]
          };
        }
        return s;
      }));
    } catch (error: any) {
      console.error(error);
      const errMessage: Message = {
        id: 'err-' + Date.now(),
        role: 'assistant',
        content: `⚠️ Failed to connect with ${activeAgent.name}. ${error?.message || 'Please try again.'}`,
        timestamp: new Date()
      };
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionToUse!.id) {
          return {
            ...s,
            messages: [...s.messages, errMessage]
          };
        }
        return s;
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <div id="main_container" className="flex h-screen bg-[#000000] text-[#e2e2e2] font-sans overflow-hidden">
      
      {/* SIDEBAR NAVIGATION */}
      <aside 
        id="navigation_sidebar" 
        className={`flex flex-col border-r border-[#1a1a1a] bg-[#050505] transition-all duration-300 ease-in-out ${
          isSidebarExpanded ? 'w-[280px]' : 'w-[80px]'
        }`}
      >
        {/* Header Branding */}
        <div id="brand_header" className="p-4 flex items-center justify-between border-b border-[#111111] h-16">
          {isSidebarExpanded ? (
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded bg-[#50C878]/10 flex items-center justify-center border border-[#50C878]/30 shadow-[0_0_10px_rgba(80,200,120,0.2)]">
                <BicepsFlexed className="w-5 h-5 text-[#50C878]" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-[#50C878] tracking-wider text-sm font-mono">Fit Bro AI</span>
                <span className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">Your Virtual Gym Bro</span>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-9 h-9 rounded bg-[#50C878]/10 flex items-center justify-center border border-[#50C878]/30 shadow-[0_0_10px_rgba(80,200,120,0.2)]">
              <BicepsFlexed className="w-5 h-5 text-[#50C878]" />
            </div>
          )}

          {/* Toggle Button */}
          {isSidebarExpanded && (
            <button 
              id="collapse_btn"
              onClick={() => setIsSidebarExpanded(false)}
              className="text-zinc-500 hover:text-[#50C878] p-1.5 rounded hover:bg-zinc-900/50 transition-colors cursor-pointer"
              title="Collapse Sidebar"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Expand Trigger when collapsed */}
        {!isSidebarExpanded && (
          <div className="py-2 flex justify-center border-b border-[#111111]">
            <button 
              id="expand_btn"
              onClick={() => setIsSidebarExpanded(true)}
              className="text-zinc-500 hover:text-[#50C878] p-2 rounded hover:bg-zinc-900 transition-colors cursor-pointer"
              title="Expand Sidebar"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* + New Chat Action */}
        <div className="p-3" id="new_chat_section">
          <button
            id="new_chat_btn"
            onClick={handleNewChat}
            className={`w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded bg-[#50C878] hover:bg-[#39FF14] text-black font-semibold text-sm transition-all duration-300 shadow-[0_0_15px_rgba(80,200,120,0.25)] hover:shadow-[0_0_20px_rgba(57,255,20,0.4)] cursor-pointer ${
              !isSidebarExpanded ? 'px-0 justify-center' : ''
            }`}
          >
            <Plus className="w-4 h-4" />
            {isSidebarExpanded && <span>New Chat</span>}
          </button>
        </div>

        {/* Scrollable Navigation / Content */}
        <div className="flex-1 overflow-y-auto px-3 space-y-6 py-2">
          
          {/* AGENTS SWITCHER */}
          <div id="agents_list" className="space-y-2">
            {isSidebarExpanded && (
              <h3 className="text-[11px] font-mono font-semibold tracking-wider text-zinc-500 uppercase px-2 mb-1">
                AGENTS
              </h3>
            )}
            
            {/* Agent: Fit Bro */}
            <button
              id="agent_fit_bro_btn"
              onClick={() => handleAgentChange('fit_bro')}
              className={`w-full flex items-center rounded p-2.5 transition-all text-left group cursor-pointer ${
                currentAgentId === 'fit_bro'
                  ? 'bg-[#50C878]/10 text-[#50C878] border border-[#50C878]/20 shadow-[inset_0_0_10px_rgba(80,200,120,0.05)] font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-950/60'
              }`}
            >
              <div className="flex items-center space-x-3 w-full">
                <div className={`p-1.5 rounded bg-zinc-900/80 border ${currentAgentId === 'fit_bro' ? 'border-[#50C878]' : 'border-zinc-800'}`}>
                  <BicepsFlexed className="w-4 h-4 text-[#50C878]" />
                </div>
                {isSidebarExpanded && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate leading-none mb-0.5">Fit Bro</p>
                    <p className="text-[10px] text-zinc-500 truncate leading-none">Biological Architect</p>
                  </div>
                )}
                {isSidebarExpanded && currentAgentId === 'fit_bro' && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[#39FF14] animate-pulse"></div>
                )}
              </div>
            </button>

            {/* Agent: Gym Bro */}
            <button
              id="agent_gym_bro_btn"
              onClick={() => handleAgentChange('gym_bro')}
              className={`w-full flex items-center rounded p-2.5 transition-all text-left group cursor-pointer ${
                currentAgentId === 'gym_bro'
                  ? 'bg-[#39FF14]/10 text-[#39FF14] border border-[#39FF14]/20 shadow-[inset_0_0_10px_rgba(57,255,20,0.05)] font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-950/60'
              }`}
            >
              <div className="flex items-center space-x-3 w-full">
                <div className={`p-1.5 rounded bg-zinc-900/80 border ${currentAgentId === 'gym_bro' ? 'border-[#39FF14]' : 'border-zinc-800'}`}>
                  <Dumbbell className="w-4 h-4 text-[#39FF14]" />
                </div>
                {isSidebarExpanded && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate leading-none mb-0.5">Gym Bro</p>
                    <p className="text-[10px] text-zinc-500 truncate leading-none">Iron Motivator</p>
                  </div>
                )}
                {isSidebarExpanded && currentAgentId === 'gym_bro' && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[#39FF14] animate-pulse"></div>
                )}
              </div>
            </button>

            {/* Agent: Mr. Cook */}
            <button
              id="agent_mr_cook_btn"
              onClick={() => handleAgentChange('mr_cook')}
              className={`w-full flex items-center rounded p-2.5 transition-all text-left group cursor-pointer ${
                currentAgentId === 'mr_cook'
                  ? 'bg-amber-400/10 text-amber-400 border border-amber-400/20 shadow-[inset_0_0_10px_rgba(251,191,36,0.05)] font-medium'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-950/60'
              }`}
            >
              <div className="flex items-center space-x-3 w-full">
                <div className={`p-1.5 rounded bg-zinc-900/80 border ${currentAgentId === 'mr_cook' ? 'border-amber-400' : 'border-zinc-800'}`}>
                  <ChefHat className="w-4 h-4 text-amber-400" />
                </div>
                {isSidebarExpanded && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate leading-none mb-0.5">Mr. Cook</p>
                    <p className="text-[10px] text-zinc-500 truncate leading-none">Macro Chef Specialist</p>
                  </div>
                )}
                {isSidebarExpanded && currentAgentId === 'mr_cook' && (
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></div>
                )}
              </div>
            </button>
          </div>

          {/* HISTORY / PREVIOUS CHATS SECTION */}
          <div id="history_section" className="space-y-1">
            {isSidebarExpanded && (
              <h3 className="text-[11px] font-mono font-semibold tracking-wider text-zinc-500 uppercase px-2 mb-2">
                HISTORY
              </h3>
            )}

            {sessions.map((sess) => {
              const isActive = sess.id === activeSessionId;
              const agentSpec = agents[sess.agentId];
              return (
                <div
                  key={sess.id}
                  className="relative group flex items-center w-full"
                >
                  <button
                    id={`chat_history_item_${sess.id}`}
                    onClick={() => handleSelectSession(sess.id)}
                    className={`w-full text-left rounded p-2 transition-all flex items-center space-x-2.5 cursor-pointer border ${
                      isSidebarExpanded ? 'pr-8' : ''
                    } ${
                      isActive 
                        ? 'bg-zinc-900/90 text-white border-zinc-800 shadow-sm' 
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/30 border-transparent'
                    }`}
                    title={sess.title}
                  >
                    <div className="p-1 rounded bg-zinc-950/90 border border-zinc-800 group-hover:border-zinc-700">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#50C878] transition-colors" />
                    </div>
                    {isSidebarExpanded && (
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate mb-0.5">{sess.title}</p>
                        <p className="text-[9px] text-zinc-500 font-mono flex items-center justify-between">
                          <span>{agentSpec.name}</span>
                        </p>
                      </div>
                    )}
                  </button>

                  {/* Delete Button (visible on hover when expanded) */}
                  {isSidebarExpanded && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        handleDeleteSession(sess.id);
                      }}
                      className="absolute right-2 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-zinc-500 hover:text-red-400 transition-all cursor-pointer z-10"
                      title="Delete chat"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

        </div>

        {/* BOTTOM USER PROFILE & SETTINGS */}
        <div id="sidebar_footer" className="p-3 border-t border-[#111111] bg-[#020202]">
          <div className="space-y-2">
            {/* Profile widget (Acts as settings trigger) */}
            <button 
              id="user_profile_widget"
              onClick={openSettings}
              className={`w-full text-left flex items-center rounded border border-[#1a1a1a] p-2 bg-[#0a0a0a] hover:bg-zinc-900/40 hover:border-zinc-800/80 transition-all cursor-pointer ${
                isSidebarExpanded ? 'space-x-3' : 'justify-center p-1'
              }`}
              title="Athlete Biometrics & Profile (Click to configure)"
            >
              <div id="avatar_badge" className="w-8 h-8 rounded bg-[#50C878] text-black font-bold flex items-center justify-center text-xs font-mono select-none flex-shrink-0">
                {getInitials(athleteName)}
              </div>
              {isSidebarExpanded && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p id="user_display_name" className="text-xs font-bold text-white truncate leading-none mb-1">{athleteName}</p>
                    <Settings className="w-3 h-3 text-zinc-500 hover:text-[#50C878] transition-colors flex-shrink-0 ml-1" />
                  </div>
                  <p id="user_subscription_status" className="text-[9px] text-[#50C878] font-mono truncate tracking-wider">PREMIUM ATHLETE</p>
                </div>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main id="chat_view_panel" className="flex-1 flex flex-col h-full bg-[#000000] relative">
        
        {/* HEADER TOP BAR */}
        <header id="chat_header_bar" className="h-16 border-b border-[#111111] bg-[#030303]/95 backdrop-blur-md flex items-center justify-between px-6 z-10">
          <div className="flex items-center space-x-3">
            {/* Active status indicator */}
            <div className="flex items-center space-x-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#39FF14] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#39FF14]"></span>
              </span>
              <span id="system_status_label" className="text-[10px] font-mono tracking-widest text-[#39FF14] uppercase font-bold">
                SYSTEM ACTIVE
              </span>
            </div>
            
            {activeSession && isSidebarExpanded && (
              <>
                <span className="text-zinc-700">|</span>
                <span className="text-xs text-zinc-400 font-mono truncate max-w-[200px]">
                  Active: {activeSession.title}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center space-x-4">
            {/* Current Active Agent Status indicator */}
            <div className="flex items-center space-x-2.5">
              <div className="text-right">
                <p id="active_agent_name" className="text-xs font-mono font-bold text-white leading-none mb-0.5">{activeAgent.name} AI</p>
                <p id="active_agent_title" className="text-[9px] font-mono text-zinc-500 uppercase tracking-wider">{activeAgent.id.replace('_', ' ')}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-zinc-950 border border-zinc-800 flex items-center justify-center">
                <BicepsFlexed className={`w-4 h-4 ${activeAgent.id === 'fit_bro' ? 'text-[#50C878]' : activeAgent.id === 'gym_bro' ? 'text-[#39FF14]' : 'text-amber-400'}`} />
              </div>
            </div>
          </div>
        </header>

        {/* CHAT MESSAGES PANEL */}
        <div 
          id="chat_messages_scroll_container"
          className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 pb-64"
        >
          {currentMessages.length === 0 ? (
            /* EMPTY STATE / WELCOME DASHBOARD */
            <div id="welcome_screen" className="max-w-2xl mx-auto flex flex-col items-center justify-center h-full min-h-[450px] text-center px-4">
              
              {/* Agent Icon box */}
              <div className="w-16 h-16 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(80,200,120,0.1)] relative group">
                <div className="absolute inset-0 bg-[#50C878]/5 blur-lg rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                {activeAgent.id === 'fit_bro' ? (
                  <BicepsFlexed className="w-8 h-8 text-[#50C878] animate-pulse" />
                ) : activeAgent.id === 'gym_bro' ? (
                  <Dumbbell className="w-8 h-8 text-[#39FF14] animate-pulse" />
                ) : (
                  <ChefHat className="w-8 h-8 text-amber-400 animate-pulse" />
                )}
              </div>

              {/* Title & description */}
              <h1 id="welcome_headline" className="text-3xl md:text-4xl font-extrabold text-white tracking-tight mb-3">
                Welcome, <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#50C878] to-[#39FF14] shadow-sm">{athleteName}</span>
              </h1>
              
              <p id="welcome_subtitle" className="text-sm md:text-base text-zinc-400 max-w-lg mb-10 leading-relaxed font-sans">
                {activeAgent.description}
              </p>

              {/* SUGGESTED TILES */}
              <div id="suggestion_grid" className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left">
                {activeAgent.suggestedQueries.map((item, index) => (
                  <button
                    key={index}
                    onClick={() => handleSendMessage(item.text)}
                    className="p-4 rounded border border-zinc-900 bg-zinc-950/80 hover:bg-zinc-900/30 hover:border-[#50C878]/30 transition-all duration-300 group text-left cursor-pointer flex flex-col justify-between h-32 relative"
                  >
                    <div className="flex justify-between items-start w-full">
                      <div className="p-2 rounded bg-zinc-900 group-hover:bg-[#50C878]/10 transition-colors">
                        {item.icon}
                      </div>
                      <span className="text-[10px] text-zinc-600 group-hover:text-[#50C878]/50 font-mono">0{index + 1}</span>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-0.5 font-mono">{item.label}</h4>
                      <p className="text-[10px] text-zinc-500 line-clamp-2 leading-snug">{item.sub}</p>
                    </div>
                  </button>
                ))}
              </div>

            </div>
          ) : (
            /* CONVERSATION STREAM */
            <div id="messages_stream" className="max-w-3xl mx-auto space-y-6">
              {currentMessages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div 
                    key={msg.id} 
                    className={`flex flex-col space-y-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    {/* Monospaced Identifier label */}
                    <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase px-1">
                      {isUser ? 'ATHLETE // USER' : `${activeAgent.name.toUpperCase()} // AGENT`}
                    </span>

                    {/* Chat Bubble card with elegant glassmorphism/borders */}
                    <div 
                      className={`p-4 rounded-md text-sm leading-relaxed max-w-[85%] border ${
                        isUser 
                          ? 'bg-zinc-900/80 text-white border-zinc-800' 
                          : 'bg-[#060606] text-zinc-100 border-[#1a1a1a] shadow-[0_4px_12px_rgba(0,0,0,0.5)]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>

                    {/* Timestamp */}
                    <span className="text-[9px] text-zinc-600 font-mono px-1">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                );
              })}

              {/* Bot typing state indicator */}
              {isLoading && (
                <div className="flex flex-col space-y-1.5 items-start">
                  <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase px-1 animate-pulse">
                    {activeAgent.name.toUpperCase()} // SYNTHESIZING RESPONSE
                  </span>
                  <div className="p-4 rounded-md bg-[#060606] border border-[#50C878]/30 max-w-xs flex items-center space-x-3">
                    <div className="flex space-x-1.5">
                      <div className="w-2.5 h-2.5 bg-[#50C878] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2.5 h-2.5 bg-[#50C878] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2.5 h-2.5 bg-[#50C878] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <span className="text-xs text-zinc-500 font-mono">Formulating macros...</span>
                  </div>
                </div>
              )}

              {/* Spacer to guarantee the bottom text is never hidden behind the absolute positioned input box */}
              <div className="h-32" />
              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* BOTTOM FIXED INPUT CONTROL CONTAINER */}
        <div id="input_controls_bar" className="absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-[#000000] via-[#000000]/95 to-transparent pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto">
            
            {/* INPUT FIELD CONTAINER */}
            <div 
              id="input_field_box"
              className="flex items-center space-x-3 p-3 rounded-lg border border-[#1a1a1a] bg-[#070707]/90 backdrop-blur-md hover:border-[#50C878]/40 focus-within:border-[#50C878] focus-within:shadow-[0_0_15px_rgba(80,200,120,0.15)] transition-all duration-300"
            >
              {/* Left active status indicator icon */}
              <div className="flex-shrink-0 pl-1">
                <Sparkles className="w-4 h-4 text-[#50C878]" />
              </div>

              {/* Input text field */}
              <input
                id="query_text_input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={`Type your query for ${activeAgent.name}...`}
                disabled={isLoading}
                className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none disabled:opacity-50 py-1"
                autoComplete="off"
              />

              {/* Functional Send Action button */}
              <button
                id="submit_query_btn"
                onClick={() => handleSendMessage()}
                disabled={isLoading || !inputText.trim()}
                className={`p-2 rounded bg-[#50C878] hover:bg-[#39FF14] text-black transition-all duration-200 cursor-pointer disabled:opacity-30 disabled:hover:bg-[#50C878] disabled:cursor-not-allowed`}
                title="Send Message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            {/* Prompt Hint Text underneath */}
            <p className="text-[10px] text-center text-zinc-600 mt-2 font-mono">
              Press Enter or click the green arrow to transmit. Powered by Gemini 3.5 Flash.
            </p>

          </div>
        </div>

      </main>

      {/* SETTINGS OVERLAY MODAL */}
      {isSettingsOpen && (
        <div id="settings_modal_overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div id="settings_modal" className="w-full max-w-lg bg-[#0a0a0a] border border-[#1a1a1a] rounded-lg shadow-[0_0_50px_rgba(80,200,120,0.15)] flex flex-col overflow-hidden max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-4 border-b border-[#1a1a1a] flex items-center justify-between bg-[#0e0e0e]">
              <div className="flex items-center space-x-2">
                <Settings className="w-5 h-5 text-[#50C878]" />
                <h3 className="text-sm font-bold font-mono text-white tracking-wider uppercase">Athlete Biometrics & Profile</h3>
              </div>
              <button 
                onClick={() => setIsSettingsOpen(false)}
                className="text-zinc-500 hover:text-white text-xs font-mono border border-zinc-800 px-2 py-1 rounded hover:bg-zinc-900 transition-colors"
              >
                CLOSE
              </button>
            </div>

            {/* Modal Body / Scrollable Form */}
            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-zinc-400 leading-relaxed font-sans mb-2">
                Configure your biological architecture attributes. These parameters will be synchronized with <span className="text-[#50C878] font-mono">Fit Bro AI</span>, <span className="text-[#39FF14] font-mono">Gym Bro</span>, and <span className="text-amber-400 font-mono">Mr. Cook</span> to tailor nutrition synthesis and torque calculations.
              </p>

              {/* Grid Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Name */}
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">ATHLETE NAME</label>
                  <input
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                    placeholder="E.g. John Doe"
                  />
                </div>

                {/* Gender */}
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">GENDER / PHYSIOLOGY</label>
                  <select
                    value={tempGender}
                    onChange={(e) => setTempGender(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Other">Custom / Refined</option>
                  </select>
                </div>

                {/* Age */}
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">AGE (YEARS)</label>
                  <input
                    type="number"
                    value={tempAge}
                    onChange={(e) => setTempAge(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                    placeholder="E.g. 28"
                  />
                </div>

                {/* Weight */}
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">WEIGHT (KG)</label>
                  <input
                    type="number"
                    value={tempWeight}
                    onChange={(e) => setTempWeight(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                    placeholder="E.g. 84"
                  />
                </div>

                {/* Height */}
                <div className="flex flex-col space-y-1">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">HEIGHT (CM)</label>
                  <input
                    type="number"
                    value={tempHeight}
                    onChange={(e) => setTempHeight(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                    placeholder="E.g. 182"
                  />
                </div>

                {/* Fitness Goal */}
                <div className="flex flex-col space-y-1 md:col-span-2">
                  <label className="text-[10px] font-mono text-[#50C878] uppercase tracking-wider">PRIMARY PHYSICAL OBJECTIVE</label>
                  <input
                    type="text"
                    value={tempGoal}
                    onChange={(e) => setTempGoal(e.target.value)}
                    className="bg-[#121212] border border-[#222] rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-[#50C878] transition-colors"
                    placeholder="E.g. Gain 5kg muscle / Increase Squat Max"
                  />
                </div>

              </div>

              {/* Bio Summary Display Panel */}
              <div className="mt-4 p-3 rounded bg-zinc-950 border border-zinc-900 text-xs text-zinc-500 font-mono">
                <span className="text-[#39FF14] text-[10px] font-bold block mb-1">LIVE SYSTEM CALCULATION</span>
                BMI estimation: {tempWeight && tempHeight ? ((parseFloat(tempWeight) / Math.pow(parseFloat(tempHeight)/100, 2)).toFixed(1)) : 'N/A'} kg/m²
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[#1a1a1a] bg-[#0e0e0e] flex items-center justify-end space-x-3">
              <button
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 text-xs font-mono text-red-300 border border-red-900/50 bg-red-500/10 hover:bg-red-500/20 hover:text-red-200 rounded transition-colors shadow-[0_0_15px_rgba(239,68,68,0.12)] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>LOG OUT</span>
              </button>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 text-xs font-mono text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                CANCEL
              </button>
              <button
                onClick={handleSaveSettings}
                className="px-4 py-2 text-xs font-mono text-black font-bold bg-[#50C878] hover:bg-[#39FF14] rounded transition-colors shadow-[0_0_15px_rgba(80,200,120,0.25)] cursor-pointer"
              >
                SAVE BIOMETRICS
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
