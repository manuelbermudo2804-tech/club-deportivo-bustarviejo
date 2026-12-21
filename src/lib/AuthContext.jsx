import React, { createContext, useState, useContext, useEffect } from 'react';
import { base44, base44AppUrl } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { createAxiosClient } from '@base44/sdk/dist/utils/axios-client';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null); // Contains only { id, public_settings }

  useEffect(() => {
    checkAppState();
    if (!Capacitor.isNativePlatform()) return undefined;

    let listener;
    let active = true;
    const handleAuthUrl = async (url) => {
      try {
        const callback = new URL(url);
        if (callback.protocol !== 'cdbustarviejo:' || callback.hostname !== 'auth') return;
        const accessToken = callback.searchParams.get('access_token');
        if (!accessToken) {
          setAuthError({ type: 'auth_required', message: 'Google no ha devuelto un token de acceso.' });
          return;
        }
        base44.auth.setToken(accessToken);
        appParams.token = accessToken;
        try { await Browser.close(); } catch { /* The browser may already be closed. */ }
        await checkAppState();
      } catch (error) {
        console.error('Native OAuth callback failed:', error);
        setAuthError({ type: 'auth_required', message: 'No se ha podido completar el acceso con Google.' });
      }
    };

    const registerListener = async () => {
      listener = await App.addListener('appUrlOpen', ({ url }) => handleAuthUrl(url));
      const launch = await App.getLaunchUrl();
      if (active && launch?.url) await handleAuthUrl(launch.url);
    };
    registerListener().catch((error) => {
      console.error('Unable to register native auth callback:', error);
      setAuthError({ type: 'auth_required', message: 'No se ha podido preparar el acceso con Google.' });
    });
    return () => {
      active = false;
      listener?.remove();
    };
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);
      
      // First, check app public settings (with token if available)
      // This will tell us if auth is required, user not registered, etc.
      const appClient = createAxiosClient({
        baseURL: `${appParams.serverUrl}/api/apps/public`,
        headers: {
          'X-App-Id': appParams.appId
        },
        token: appParams.token, // Include token if available
        interceptResponses: true
      });
      
      try {
        const publicSettings = await appClient.get(`/prod/public-settings/by-id/${appParams.appId}`);
        setAppPublicSettings(publicSettings);
        
        // If we got the app public settings successfully, check if user is authenticated
        if (appParams.token) {
          await checkUserAuth();
        } else {
          setIsLoadingAuth(false);
          setIsAuthenticated(false);
        }
        setIsLoadingPublicSettings(false);
      } catch (appError) {
        console.error('App state check failed:', appError);
        
        // Handle app-level errors
        if (appError.status === 403 && appError.data?.extra_data?.reason) {
          const reason = appError.data.extra_data.reason;
          if (reason === 'auth_required') {
            setAuthError({
              type: 'auth_required',
              message: 'Authentication required'
            });
          } else if (reason === 'user_not_registered') {
            setAuthError({
              type: 'user_not_registered',
              message: 'User not registered for this app'
            });
          } else {
            setAuthError({
              type: reason,
              message: appError.message
            });
          }
        } else {
          setAuthError({
            type: 'unknown',
            message: appError.message || 'Failed to load app'
          });
        }
        setIsLoadingPublicSettings(false);
        setIsLoadingAuth(false);
      }
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const loginWithPassword = async (email, password) => {
    const result = await base44.auth.loginViaEmailPassword(email, password);
    if (!result?.access_token) throw new Error('Base44 no ha devuelto un token de acceso.');
    base44.auth.setToken(result.access_token);
    appParams.token = result.access_token;
    await checkAppState();
    return result;
  };

  const requestPasswordReset = async (email) => {
    if (!email?.trim()) throw new Error('Introduce primero tu correo electrónico.');
    return base44.auth.resetPasswordRequest(email.trim());
  };

  const loginWithGoogle = async () => {
    if (!Capacitor.isNativePlatform()) throw new Error('El acceso Google nativo solo está disponible en la aplicación TPV.');
    const redirectUrl = 'cdbustarviejo://auth';
    const query = new URLSearchParams({ app_id: appParams.appId, from_url: redirectUrl });
    const loginUrl = `${base44AppUrl}/api/apps/auth/login?${query.toString()}`;
    await Browser.open({ url: loginUrl, presentationStyle: 'popover' });
  };

  const checkUserAuth = async () => {
    try {
      // Now check if the user is authenticated
      setIsLoadingAuth(true);
      const currentUser = await base44.auth.me();
      setUser(currentUser);
      setIsAuthenticated(true);
      setIsLoadingAuth(false);
    } catch (error) {
      console.error('User auth check failed:', error);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      
      // If user auth fails, it might be an expired token
      if (error.status === 401 || error.status === 403) {
        setAuthError({
          type: 'auth_required',
          message: 'Authentication required'
        });
      }
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    
    if (shouldRedirect) {
      // Use the SDK's logout method which handles token cleanup and redirect
      base44.auth.logout(window.location.href);
    } else {
      // Just remove the token without redirect
      base44.auth.logout();
    }
  };

  const navigateToLogin = () => {
    // Use the SDK's redirectToLogin method
    base44.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      logout,
      navigateToLogin,
      checkAppState,
      loginWithPassword,
      requestPasswordReset,
      loginWithGoogle
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
