import { useEffect, useState } from 'react'
import MedZyraWorkflow from '@/components/MedZyraWorkflow'
import NotFound from '@/components/NotFound'
import PasswordReset from '@/components/PasswordReset'
import { getCurrentPatient } from '@/services/auth-actions'

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname)
  const [currentUser, setCurrentUser] = useState(() => getCurrentPatient())

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname)
      setCurrentUser(getCurrentPatient())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (pathname === '/dashboard' && (!currentUser || currentUser.role !== 'patient')) {
      window.history.replaceState({}, '', '/')
      setPathname('/')
    } else if (pathname === '/doctor' && (!currentUser || currentUser.role !== 'doctor')) {
      window.history.replaceState({}, '', '/')
      setPathname('/')
    }
  }, [pathname, currentUser])

  const navigate = (nextPath, nextUser) => {
    if (nextUser !== undefined) {
      setCurrentUser(nextUser)
    } else {
      setCurrentUser(getCurrentPatient())
    }
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath)
    }
    setPathname(nextPath)
  }

  if (pathname === '/') {
    return <MedZyraWorkflow initialUser={currentUser} onNavigate={navigate} />
  }

  if (pathname === '/dashboard') {
    if (!currentUser || currentUser.role !== 'patient') {
      return null
    }
    return <MedZyraWorkflow initialUser={currentUser} initialScreen="dashboard" onNavigate={navigate} />
  }

  if (pathname === '/doctor') {
    if (!currentUser || currentUser.role !== 'doctor') {
      return null
    }
    return <MedZyraWorkflow initialUser={currentUser} initialScreen="doctor" onNavigate={navigate} />
  }

  if (pathname === '/reset-password') {
    return <PasswordReset onGoHome={() => navigate('/')} />
  }

  return <NotFound onGoHome={() => navigate('/')} />
}
