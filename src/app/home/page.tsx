'use client';

import Button from '@/components/Button';
import Dropdown from '@/components/Dropdown';
import Fieldset from '@/components/Fieldset';
import Input from '@/components/Input';
import MovieLinksDialog from '@/components/MovieLinksDialog';
import MovieResultCard from '@/components/MovieResultCard';
import Option, { DropdownOption } from '@/components/Option';
import { historyService } from '@/services/HistoryService';
import { groupMovies, type MovieResultGroup } from '@/services/MovieGrouping';
import { MovieApi, type Movie } from '@/services/MovieService';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const resultsPerPage = 12;

function sortResults(results: Movie[], option: DropdownOption['value']): Movie[] {
  const sortedResults = [...results];

  if (option === 'peers') {
    sortedResults.sort((a, b) => b.Peers - a.Peers);
  } else if (option === 'seeders') {
    sortedResults.sort((a, b) => b.Seeders - a.Seeders);
  } else if (option === 'best') {
    sortedResults.sort((a, b) => {
      const scoreA = a.Peers * 0.6 + a.Seeders * 0.4;
      const scoreB = b.Peers * 0.6 + b.Seeders * 0.4;
      return scoreB - scoreA;
    });
  }

  return sortedResults;
}

export default function Home() {
  let api = new MovieApi();
  let [searchQuery, setSearchQuery] = useState('');
  let [resultsQuery, setResultsQuery] = useState('');
  let [originalResults, setOriginalResults] = useState<Movie[]>([]);
  let [isLoading, setIsLoading] = useState(false);
  let [sortOption, setSortOption] = useState<DropdownOption['value']>('none');
  let [selectedGroup, setSelectedGroup] = useState<MovieResultGroup | null>(null);
  let [hasSearched, setHasSearched] = useState(false);
  let [currentPage, setCurrentPage] = useState(1);
  let [posterPaths, setPosterPaths] = useState<Record<string, string | null>>({});
  const posterCache = useRef(new Map<string, string | null>());
  const searchResults = useMemo(() => sortResults(originalResults, sortOption), [originalResults, sortOption]);
  const movieGroups = useMemo(() => groupMovies(searchResults, resultsQuery), [searchResults, resultsQuery]);
  const pageCount = Math.ceil(movieGroups.length / resultsPerPage);
  const currentPageGroups = useMemo(
    () => movieGroups.slice((currentPage - 1) * resultsPerPage, currentPage * resultsPerPage),
    [movieGroups, currentPage]
  );
  const closeSelectedGroup = useCallback(() => setSelectedGroup(null), []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSortOption = localStorage.getItem('sortOption') as DropdownOption['value'] | null;
      const restoredSortOption = savedSortOption === 'quality' ? 'none' : savedSortOption || 'none';
      setSortOption(restoredSortOption);
      if (savedSortOption === 'quality') localStorage.setItem('sortOption', 'none');

      const savedQuery = sessionStorage.getItem('searchQuery');
      const savedResults = sessionStorage.getItem('originalResults');
      
      if (savedQuery) {
        setSearchQuery(savedQuery);
        setResultsQuery(savedQuery);
      }
      
      if (savedResults) {
        try {
          const parsedResults = JSON.parse(savedResults);
          setOriginalResults(parsedResults);
        } catch (e) {
          console.error('Erro ao recuperar resultados do sessionStorage', e);
        }
      }
    }
  }, []);

  useEffect(() => {
    if (currentPage > Math.max(pageCount, 1)) {
      setCurrentPage(Math.max(pageCount, 1));
    }
  }, [currentPage, pageCount]);

  useEffect(() => {
    if (currentPageGroups.length === 0) return;

    const cachedPosters: Record<string, string | null> = {};
    const groupsToLoad = currentPageGroups.filter(group => {
      if (!posterCache.current.has(group.key)) return true;
      cachedPosters[group.key] = posterCache.current.get(group.key) ?? null;
      return false;
    });

    if (Object.keys(cachedPosters).length > 0) {
      setPosterPaths(previous => ({ ...previous, ...cachedPosters }));
    }
    if (groupsToLoad.length === 0) return;

    const controller = new AbortController();

    async function loadPagePosters() {
      try {
        const response = await fetch('/api/tmdb/posters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: groupsToLoad.map(group => ({ key: group.key, title: group.title })),
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const errorData = (await response.json().catch(() => null)) as { error?: unknown } | null;
          const message = typeof errorData?.error === 'string'
            ? errorData.error
            : `TMDB poster lookup failed (${response.status})`;
          throw new Error(message);
        }

        const data = (await response.json()) as { posters?: unknown };
        if (!data.posters || typeof data.posters !== 'object' || Array.isArray(data.posters)) {
          throw new Error('TMDB poster response has an invalid shape');
        }

        const returnedPosters = data.posters as Record<string, unknown>;
        const loadedPosters: Record<string, string | null> = {};
        for (const group of groupsToLoad) {
          const posterPath = returnedPosters[group.key];
          if (typeof posterPath !== 'string' && posterPath !== null) {
            throw new Error('TMDB poster response is missing a requested title');
          }

          loadedPosters[group.key] = posterPath;
          posterCache.current.set(group.key, posterPath);
        }

        setPosterPaths(previous => ({ ...previous, ...loadedPosters }));
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('[tmdb] Failed to load posters for this page', error);
        }
      }
    }

    void loadPagePosters();
    return () => controller.abort();
  }, [currentPageGroups]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('searchQuery', searchQuery);
    }
  }, [searchQuery]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('originalResults', JSON.stringify(originalResults));
    }
  }, [originalResults]);

  const handleSearch = async () => {
    if (searchQuery.trim() === '') {
      setOriginalResults([]);
      setResultsQuery('');
      setCurrentPage(1);
      setIsLoading(false);
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    setHasSearched(true);
    setSelectedGroup(null);

    try {
      const query = searchQuery.trim();
      const data = await api.search(query);
      setResultsQuery(query);
      setCurrentPage(1);
      setOriginalResults(data.Results);
    } catch (error) {
      console.error('Erro na busca:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setResultsQuery('');
    setOriginalResults([]);
    setCurrentPage(1);
    setIsLoading(false);
    setSelectedGroup(null);
    setHasSearched(false);

    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('searchQuery');
      sessionStorage.removeItem('originalResults');
    }
  };

  const handleSortOption = (option: 'none' | 'peers' | 'seeders' | 'best') => {
    setSortOption(option);

    if (typeof window !== 'undefined') localStorage.setItem('sortOption', option);
  };

  const handleDownload = async (movie: Movie) => {
    try {
      await historyService.addToHistory(movie);
    } catch (error) {
      console.error('Erro ao adicionar ao histórico:', error);
    }
  };

  return (
    <main className='flex min-h-screen flex-col items-center'>
      <section className='flex w-full flex-col items-center justify-center px-4 pb-4 pt-6 sm:pt-10'>
        <p className='mb-5 max-w-2xl text-center text-sm leading-relaxed sm:mb-6 sm:text-base'>
          Aqui você pode pesquisar <span className='font-semibold'>filmes</span> e{' '}
          <span className='font-semibold'>séries</span> (talvez outras mídias também), e baixar torrents de forma fácil.
        </p>

        <Fieldset
          type='join'
          className='w-full max-w-xl'
          legend={
            <>
              <Search /> <span>Pesquisar</span>
            </>
          }
        >
          <Input
            placeholder='Digite um filme...'
            className='join-item input-neutral h-12 min-w-0 w-full flex-1'
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            clearable
            onClear={handleClearSearch}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                handleSearch();
              }
            }}
          />
          <Button
            className='join-item btn-primary min-h-12 shrink-0 px-3 sm:px-5'
            onClick={handleSearch}
          >
            <span className='sm:hidden'>Buscar</span>
            <span className='hidden sm:inline'>Pesquisar</span>
          </Button>
        </Fieldset>

        <div className='flex gap-4'>
          <Dropdown
            title='Ordenação:'
            selectedValue={sortOption}
          >
            <Option
              label='Padrão'
              description='Nenhuma (sem ordenação)'
              action={() => handleSortOption('none')}
              value='none'
            />
            <Option
              label='Peers ↓'
              description='Peers (maior para menor)'
              action={() => handleSortOption('peers')}
              value='peers'
            />
            <Option
              label='Seeders ↓'
              description='Seeders (maior para menor)'
              action={() => handleSortOption('seeders')}
              value='seeders'
            />
            <Option
              label='Combinado ⭐'
              description='Combinação de peers e seeders'
              action={() => handleSortOption('best')}
              value='best'
            />
          </Dropdown>
        </div>
      </section>

      <section id='search-results' className='w-full max-w-7xl px-3 pb-12 pt-3 sm:px-4 sm:pt-4'>
        {isLoading ? (
          <div className='flex flex-col items-center py-16 animate-pulse'>
            <p className='mb-6 italic text-gray-500 text-center'>
              Infelizmente o tempo de procura pode demorar um pouco, então tenha paciência.
            </p>
            <span className='loading loading-ring loading-xl'></span>
          </div>
        ) : (
          <>
            {searchResults.length > 0 && (
              <>
                <p className='mb-4 px-1 text-sm text-base-content/60'>
                  {movieGroups.length} {movieGroups.length === 1 ? 'título' : 'títulos'} · {searchResults.length}{' '}
                  {searchResults.length === 1 ? 'link encontrado' : 'links encontrados'}
                </p>
                <div className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
                  {currentPageGroups.map(group => (
                    <MovieResultCard
                      key={group.key}
                      group={group}
                      posterPath={posterPaths[group.key] ?? null}
                      onOpen={() => setSelectedGroup(group)}
                    />
                  ))}
                </div>
                {pageCount > 1 && (
                  <nav
                    className='mt-6 flex items-center justify-center gap-3'
                    aria-label='Paginação dos resultados'
                  >
                    <button
                      type='button'
                      className='btn btn-outline min-h-11'
                      onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                      disabled={currentPage === 1}
                      aria-label='Página anterior'
                    >
                      <ChevronLeft className='h-4 w-4' />
                      <span className='hidden sm:inline'>Anterior</span>
                    </button>
                    <span className='min-w-24 text-center text-sm' aria-live='polite'>
                      Página {currentPage} de {pageCount}
                    </span>
                    <button
                      type='button'
                      className='btn btn-outline min-h-11'
                      onClick={() => setCurrentPage(page => Math.min(pageCount, page + 1))}
                      disabled={currentPage === pageCount}
                      aria-label='Próxima página'
                    >
                      <span className='hidden sm:inline'>Próxima</span>
                      <ChevronRight className='h-4 w-4' />
                    </button>
                  </nav>
                )}
              </>
            )}
            {hasSearched && searchResults.length === 0 && (
              <p className='py-12 text-center text-base-content/60'>Nenhum link encontrado para essa busca.</p>
            )}
          </>
        )}
      </section>

      {selectedGroup && (
        <MovieLinksDialog
          group={selectedGroup}
          onClose={closeSelectedGroup}
          onDownload={handleDownload}
        />
      )}
    </main>
  );
}
