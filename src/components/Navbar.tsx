'use client';

import Link from 'next/link';
import { History, LogOut } from 'lucide-react';

type NavbarProps = {
  isAuthenticated: boolean;
  claims: any;
};

const Navbar = ({ isAuthenticated, claims }: NavbarProps) => {
  const getPlaceholderImage = (username?: string) => {
    if (username) {
      const hash = btoa(username.toLowerCase()).slice(0, 32);
      return `https://www.gravatar.com/avatar/${hash}?d=identicon&s=40`;
    }
    return 'https://www.gravatar.com/avatar/?d=mp&s=40';
  };

  const handleLogout = () => {
    window.location.href = '/api/auth/signout';
  };

  return (
    <div className='navbar min-h-14 bg-base-200 px-2 shadow-sm sm:px-4'>
      <div className='navbar-start min-w-0 flex-1'>
        {/* <div className='dropdown'>
          <div
            tabIndex={0}
            role='button'
            className='btn btn-ghost btn-circle'
          >
            <svg
              xmlns='http://www.w3.org/2000/svg'
              className='h-5 w-5'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
            >
              {' '}
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2'
                d='M4 6h16M4 12h16M4 18h7'
              />{' '}
            </svg>
          </div>
          <ul
            tabIndex={0}
            className='menu menu-sm dropdown-content bg-base-100 rounded-box z-1 mt-3 w-52 p-2 shadow'
          >
            <li>
              <a >Nada aqui</a>
            </li>
          </ul>
        </div> */}
        <ul>
          <li>
            <Link
              className='btn btn-ghost min-h-11 gap-2 px-2 sm:btn-outline sm:px-3'
              href='/home/history'
              aria-label='Abrir histórico'
            >
              <History className='h-5 w-5 shrink-0' />
              <span className='hidden sm:inline'>Histórico</span>
            </Link>
          </li>
        </ul>
      </div>
      <div className='navbar-center flex-none'>
        <Link href='/home' className='btn btn-ghost min-h-11 px-2 text-xl font-bold sm:text-2xl md:text-3xl'>
          PDZ+
        </Link>
      </div>
      <div className='navbar-end min-w-0 flex-1 gap-1'>
        <div
          role='button'
          className='dropdown dropdown-end flex min-h-11 min-w-11 items-center gap-2 btn p-0 sm:gap-3'
          tabIndex={0}
          aria-label='Menu da conta'
        >
          <div className=''>
            <div className='avatar'>
              <div className='w-9 rounded-full sm:w-10'>
                <img
                  alt='Profile picture'
                  src={claims?.picture || getPlaceholderImage(claims?.username || claims?.name || claims?.sub)}
                  onError={e => {
                    const target = e.target as HTMLImageElement;
                    if (target.src !== getPlaceholderImage(claims?.username || claims?.name || claims?.sub)) {
                      target.src = getPlaceholderImage(claims?.username || claims?.name || claims?.sub);
                    }
                  }}
                />
              </div>
            </div>
            <ul
              tabIndex={0}
              className='menu menu-sm dropdown-content z-[20] mt-2 w-48 rounded-xl border border-base-300 bg-base-200 p-2 shadow-lg'
            >
              <li>
                <button
                  type='button'
                  className='min-h-11 rounded-lg px-3 text-base-content transition-colors hover:bg-error/10 hover:text-error'
                  onClick={handleLogout}
                >
                  <LogOut className='h-4 w-4' />
                  <span>Sair</span>
                </button>
              </li>
            </ul>
          </div>
          {isAuthenticated && claims && (
            <div className='navbar-user hidden min-w-0 max-w-32 truncate md:block'>
              <span className='font-bold'>{claims.username || claims.name || claims.sub}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Navbar;
