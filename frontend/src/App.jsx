import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { clearPrefetchedPublicSite, prefetchPublicSite } from './api/publicEvents'
import CookieConsent from './components/layout/CookieConsent'
import Footer from './components/layout/Footer'
import Header from './components/layout/Header'
import RequireAuth from './components/auth/RequireAuth'
import ErrorBoundary from './components/ErrorBoundary'
import BrandLoader from './components/ui/BrandLoader'
import EventLoader from './components/site/EventLoader'
import { eventSlugFromPath, isGuestPath } from './utils/eventLook'
import { syncTranslationForRoute } from './utils/translation'
import { trackPageView } from './utils/tagManager'
import PageAnimations from './components/PageAnimations'
import ScrollToTop from './components/ScrollToTop'
import BackToTop from './components/layout/BackToTop'

const Builder = lazy(() => import('./pages/Builder'))
const CookiesPolicy = lazy(() => import('./pages/CookiesPolicy'))
const CreateEvent = lazy(() => import('./pages/CreateEvent'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Analytics = lazy(() => import('./pages/dashboard/Analytics'))
const CheckIn = lazy(() => import('./pages/dashboard/CheckIn'))
const Communication = lazy(() => import('./pages/dashboard/Communication'))
const Conference = lazy(() => import('./pages/dashboard/Conference'))
const Gallery = lazy(() => import('./pages/dashboard/Gallery'))
const GiftRegistry = lazy(() => import('./pages/dashboard/GiftRegistry'))
const GuestBook = lazy(() => import('./pages/dashboard/GuestBook'))
const Guests = lazy(() => import('./pages/dashboard/Guests'))
const Invitations = lazy(() => import('./pages/dashboard/Invitations'))
const LoadingPage = lazy(() => import('./pages/LoadingPage'))
const MyEvents = lazy(() => import('./pages/dashboard/MyEvents'))
const Notifications = lazy(() => import('./pages/dashboard/Notifications'))
const Program = lazy(() => import('./pages/dashboard/Program'))
const SeatingPlan = lazy(() => import('./pages/dashboard/SeatingPlan'))
const Settings = lazy(() => import('./pages/dashboard/Settings'))
const MyReview = lazy(() => import('./pages/dashboard/MyReview'))
const Ticketing = lazy(() => import('./pages/dashboard/Ticketing'))
const Ecosystem = lazy(() => import('./pages/Ecosystem'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const GiftRegistryPublic = lazy(() => import('./pages/GiftRegistryPublic'))
const GuestInvitation = lazy(() => import('./pages/GuestInvitation'))
const Home = lazy(() => import('./pages/Home'))
const LegalNotice = lazy(() => import('./pages/LegalNotice'))
const Login = lazy(() => import('./pages/Login'))
const MiniSite = lazy(() => import('./pages/MiniSite'))
const EventWall = lazy(() => import('./pages/EventWall'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Pricing = lazy(() => import('./pages/Pricing'))
const PublicGuestRegistration = lazy(() => import('./pages/PublicGuestRegistration'))
const TicketModels = lazy(() => import('./pages/TicketModels'))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const CheckEmail = lazy(() => import('./pages/CheckEmail'))
const Signup = lazy(() => import('./pages/Signup'))
const Support = lazy(() => import('./pages/Support'))
const Templates = lazy(() => import('./pages/Templates'))
const TemplateDemo = lazy(() => import('./pages/TemplateDemo'))
const TermsOfService = lazy(() => import('./pages/TermsOfService'))
const MyWishes = lazy(() => import('./pages/MyWishes'))
const SentWishes = lazy(() => import('./pages/SentWishes'))
const WishAlertsOff = lazy(() => import('./pages/WishAlertsOff'))
const WishLinkCreate = lazy(() => import('./pages/WishLinkCreate'))
const WishPage = lazy(() => import('./pages/WishPage'))

// Premiers liens de vœux partagés (/voeux/{slug}) : même page à sa nouvelle adresse.
function OldWishLink () {
  return <Navigate to={`/v/${encodeURIComponent(useParams().slug)}`} replace />
}

function SiteLayout ({ children }) {
  return (
    <div className='flex min-h-svh flex-col'>
      <Header />
      <main className='touch-ui flex-1'>{children}</main>
      <Footer />
    </div>
  )
}

// Pages des invités : chargement aux couleurs de l'événement, sans la marque TBF Moment.
function RouteLoader ({ children }) {
  const { pathname } = useLocation()
  const guestPage = isGuestPath(pathname)
  const eventSlug = eventSlugFromPath(pathname)
  useEffect(() => {
    if (!eventSlug) return undefined

    const controller = new AbortController()
    prefetchPublicSite(eventSlug, { signal: controller.signal }).catch(() => {})
    return () => {
      controller.abort()
      clearPrefetchedPublicSite(eventSlug)
    }
  }, [eventSlug])
  // Anglais : traduction partout sauf sur les pages des invités.
  useEffect(() => syncTranslationForRoute(pathname), [pathname])
  // Mesure d'audience (seulement si les cookies optionnels sont acceptés).
  useEffect(() => trackPageView(pathname), [pathname])
  return (
    <Suspense fallback={guestPage ? <EventLoader slug={eventSlugFromPath(pathname)} /> : <BrandLoader />}>
      {children}
    </Suspense>
  )
}

function App () {
  return (
    <>
      {/* Page d'erreur au lieu d'un écran blanc si une page plante. */}
      <ScrollToTop />
      <BackToTop />
      <PageAnimations />
      <ErrorBoundary>
      <RouteLoader>
        <Routes>
          <Route
            path='/'
            element={
              <SiteLayout>
                <Home />
              </SiteLayout>
            }
          />
          <Route path='/connexion' element={<Login />} />
          <Route path='/mot-de-passe-oublie' element={<ForgotPassword />} />
          <Route
            path='/reinitialiser-mot-de-passe'
            element={<ResetPassword />}
          />
          <Route path='/verifier-email' element={<VerifyEmail />} />
          <Route path='/inscription' element={<Signup />} />
          <Route path='/inscription/verifiez-vos-emails' element={<CheckEmail />} />
          <Route path='/modeles' element={<Templates />} />
          <Route path='/modeles/:theme' element={<TemplateDemo />} />
          <Route path='/tarifs' element={<Pricing />} />
          <Route path='/billets' element={<TicketModels />} />
          <Route path='/ecosysteme' element={<Ecosystem />} />
          <Route path='/support' element={<Support />} />
          <Route path='/mentions-legales' element={<LegalNotice />} />
          <Route path='/cgu' element={<TermsOfService />} />
          <Route path='/confidentialite' element={<PrivacyPolicy />} />
          <Route path='/cookies' element={<CookiesPolicy />} />
          <Route path='/politique-cookies' element={<CookiesPolicy />} />
          <Route
            path='/loading'
            element={<LoadingPage />}
          />
          <Route
            path='/chargement'
            element={<LoadingPage />}
          />
          <Route path='/invitation/:code' element={<GuestInvitation />} />
          <Route path='/cadeaux/:code' element={<GiftRegistryPublic />} />
          <Route path='/voeux' element={<WishLinkCreate />} />
          <Route path='/voeux/:slug' element={<OldWishLink />} />
          <Route path='/v/:slug' element={<WishPage />} />
          <Route path='/mes-voeux/envoyes' element={<SentWishes />} />
          <Route path='/mes-voeux/alertes' element={<WishAlertsOff />} />
          <Route
            path='/mes-voeux'
            element={
              <RequireAuth>
                <MyWishes />
              </RequireAuth>
            }
          />
          <Route path='/e/:slug/inscription' element={<><MiniSite /><PublicGuestRegistration /></>} />
          <Route path='/e/:slug' element={<MiniSite />} />
          <Route path='/e/:slug/mur' element={<EventWall />} />
          <Route path='/e/:slug/projection' element={<EventWall />} />

          <Route
            path='/dashboard'
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/evenements'
            element={
              <RequireAuth>
                <MyEvents />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/evenements/nouveau'
            element={
              <RequireAuth>
                <CreateEvent />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/evenements/:id/modifier'
            element={
              <RequireAuth>
                <CreateEvent />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/invitations'
            element={
              <RequireAuth>
                <Invitations />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/notifications'
            element={
              <RequireAuth>
                <Notifications />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/communication'
            element={
              <RequireAuth>
                <Communication />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/participants'
            element={
              <RequireAuth>
                <Guests />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/billetterie'
            element={
              <RequireAuth>
                <Ticketing />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/checkin'
            element={
              <RequireAuth>
                <CheckIn />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/galerie'
            element={
              <RequireAuth>
                <Gallery />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/livre-dor'
            element={
              <RequireAuth>
                <GuestBook />
              </RequireAuth>
            }
          />
          <Route path='/dashboard/voeux' element={<Navigate to='/mes-voeux' replace />} />
          <Route
            path='/dashboard/statistiques'
            element={
              <RequireAuth>
                <Analytics />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/avis'
            element={
              <RequireAuth>
                <MyReview />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/parametres'
            element={
              <RequireAuth>
                <Settings />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/programme'
            element={
              <RequireAuth>
                <Program />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/plan-de-table'
            element={
              <RequireAuth>
                <SeatingPlan />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/liste-mariage'
            element={
              <RequireAuth>
                <GiftRegistry />
              </RequireAuth>
            }
          />
          <Route
            path='/dashboard/conference'
            element={
              <RequireAuth>
                <Conference />
              </RequireAuth>
            }
          />

          <Route
            path='/builder/:eventId'
            element={
              <RequireAuth>
                <Builder />
              </RequireAuth>
            }
          />

          <Route
            path='*'
            element={
              <SiteLayout>
                <NotFound />
              </SiteLayout>
            }
          />
        </Routes>
      </RouteLoader>
      </ErrorBoundary>
      {/* Pas de bandeau cookies dans un cadre (aperçu « Téléphone » d'un modèle). */}
      {window.self === window.top && <CookieConsent />}
    </>
  )
}

export default App