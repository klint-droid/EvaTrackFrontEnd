import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  Lock,
  Award,
  IdCard,
  CheckCircle2,
} from "lucide-react";
import API from "../api";
import placeImage from "../assets/place.png";
import evaTrackLogo from "../assets/evatrack_logo_stacked.svg";
import { useUserStore } from "../store/useUserStore";
import { Input } from "../ui/Input";
import ForgotPasswordWizard from "../components/auth/ForgotPasswordWizard";

function Login() {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [mode, setMode] = useState("login");

  const navigate = useNavigate();

  const openForgotPassword = (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setMode("forgot");
  };

  const backToLogin = () => {
    setError("");
    setMode("login");
  };

  const handleResetSuccess = ({ userId: resetUserId, message }) => {
    setUserId(resetUserId);
    setPassword("");
    setError("");
    setSuccessMessage(message);
    setMode("login");
  };

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!userId.trim() || !password.trim()) {
      setError("Please enter both User ID and Password.");
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      await API.get("/sanctum/csrf-cookie");

      const response = await API.post("/api/login", {
        user_id: userId,
        password,
      });

      // Remove any legacy token from localStorage.
      // Authentication is now secured via HttpOnly access_token cookie set by the backend.
      localStorage.removeItem("token");
      const loggedInUser = response.data.user;
      useUserStore.getState().setUser(loggedInUser);

      if (loggedInUser?.role === "super_admin") {
        navigate("/user-management");
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
          "Invalid User ID or Password. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col md:flex-row bg-[#F8F9FC] font-sans overflow-hidden">
      {/* ── LEFT COLUMN: SIGN IN / FORGOT PASSWORD FORM ── */}
      <section className="w-full md:w-[45%] lg:w-[40%] xl:w-[35%] flex flex-col justify-between bg-white dark:bg-slate-900 px-6 sm:px-10 py-10 shadow-2xl z-10 relative">
        {/* Top Header Row */}
        <div className="flex items-center justify-start">
          {mode === "forgot" ? (
            <button
              type="button"
              onClick={backToLogin}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 transition-colors uppercase tracking-wider group cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
              Back to Sign In
            </button>
          ) : (
            <Link
              to="/"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 transition-colors uppercase tracking-wider group"
            >
              <ArrowLeft className="h-4 w-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
              Portal
            </Link>
          )}
        </div>

        {/* Form Container */}
        <div className="my-auto py-10 max-w-[360px] w-full mx-auto">
          {mode === "login" ? (
            <>
              <div className="mb-8 text-left">
                <h1 className="text-3.5xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                  Sign In
                </h1>
                <div className="flex items-center gap-2 mt-2">
                  <div className="h-[2px] w-6 bg-blue-600 dark:bg-blue-400 rounded"></div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                    Official Personnel Access
                  </span>
                </div>
              </div>

              {successMessage && (
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 dark:border-emerald-800 p-4 text-xs font-semibold text-emerald-700 dark:text-emerald-300 animate-in fade-in slide-in-from-top-2 duration-300 text-left">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-emerald-500" />
                  <span>{successMessage}</span>
                </div>
              )}

              {error && (
                <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-rose-950/50 dark:border-rose-800 p-4 text-xs font-semibold text-red-700 dark:text-rose-300 animate-in fade-in slide-in-from-top-2 duration-300 text-left">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-none text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-5 text-left">
                <Input
                  id="userId"
                  label="Official User ID"
                  type="text"
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="EVA-BRGY-01"
                  icon={IdCard}
                />

                <div>
                  <Input
                    id="password"
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    icon={Lock}
                    rightAction={
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        className="text-slate-400 transition hover:text-slate-700 dark:text-slate-200 focus:outline-none"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-4.5 w-4.5" />
                        ) : (
                          <Eye className="h-4.5 w-4.5" />
                        )}
                      </button>
                    }
                  />
                </div>

                <div className="flex items-center justify-start pt-1">
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 dark:shadow-none transition-all active:scale-[0.98] ${
                      isLoading
                        ? "cursor-not-allowed bg-blue-600/70"
                        : "bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                    }`}
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <svg
                          className="h-4 w-4 animate-spin text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        Signing In...
                      </span>
                    ) : (
                      <span>Sign In</span>
                    )}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <ForgotPasswordWizard
              initialIdentifier={userId.trim()}
              onResetSuccess={handleResetSuccess}
            />
          )}
        </div>

        {/* Bottom Secured Footer */}
        <div className="text-center pt-8 border-t border-slate-100 dark:border-slate-800">
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">
            Secured by Barangay Disaster Management Authority
          </p>
          <div className="flex items-center justify-center gap-4 text-slate-400">
            <ShieldCheck size={16} />
            <Lock size={15} />
            <Award size={16} />
          </div>
        </div>
      </section>

      {/* ── RIGHT COLUMN: BACKDROP IMAGE AND METRICS OVERLAY ── */}
      <section className="hidden md:flex md:w-[55%] lg:w-[60%] xl:w-[65%] bg-[#081424] relative overflow-hidden items-center justify-center p-12 lg:p-20 select-none">
        <img
          src={placeImage}
          alt="Backdrop image showing crisis planning location"
          className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none mix-blend-luminosity z-0"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/70 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-0 bg-slate-950/20 pointer-events-none z-10" />

        <div className="relative max-w-[480px] w-full text-center flex flex-col items-center z-20">
          <div className="bg-slate-950/60 border border-white/[0.08] backdrop-blur-xl p-8 sm:p-10 rounded-[2.5rem] shadow-2xl flex flex-col items-center justify-center w-full transform hover:scale-[1.01] transition-transform duration-500">
            <img
              src={evaTrackLogo}
              alt="EvaTrack logo"
              className="h-28 w-auto object-contain mb-1"
            />

            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-4">
              Barangay Evacuation System
            </span>

            <div className="h-[1px] w-32 bg-gradient-to-r from-transparent via-slate-800 to-transparent mb-5" />

            <p className="text-slate-300 text-[13px] leading-relaxed font-semibold">
              Ensuring real-time response and resource transparency across
              evacuation centers. EvaTrack centralizes multi-agency data to
              protect communities during critical environmental events.
            </p>

            <div className="flex items-center gap-2 px-3 py-1 bg-white/10 border border-white/10 rounded-full text-[9px] font-black uppercase tracking-wider text-sky-300 mt-6">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-sky-500" />
              </span>
              Barangay Level Disaster Coordination
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
