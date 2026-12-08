import type { MovieResultGroup } from '@/services/MovieGrouping';
import MoviePoster from '@/components/MoviePoster';
import { ChevronRight } from 'lucide-react';

interface MovieResultCardProps {
  group: MovieResultGroup;
  posterPath: string | null;
  onOpen: () => void;
}

export default function MovieResultCard({ group, posterPath, onOpen }: MovieResultCardProps) {
  return (
    <button
      type='button'
      onClick={onOpen}
      className='card group flex min-h-36 w-full flex-row cursor-pointer overflow-hidden rounded-2xl border border-base-300/80 bg-base-200 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-base-100'
      aria-label={`Ver ${group.results.length} links para ${group.title}`}
    >
      <MoviePoster posterPath={posterPath} />
      <div className='card-body min-w-0 flex-1 justify-center gap-2 p-3 sm:p-4'>
        <h2 className='card-title line-clamp-3 break-words text-sm sm:text-base'>{group.title}</h2>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='badge badge-primary badge-outline'>
            {group.results.length} {group.results.length === 1 ? 'link' : 'links'}
          </span>
          {group.highestQuality && (
            <span className='badge badge-secondary badge-outline'>{group.highestQuality}</span>
          )}
        </div>
        <div className='mt-1 flex items-center justify-between text-sm text-base-content/70 transition-colors group-hover:text-primary'>
          <span>Abrir opções</span>
          <ChevronRight className='h-4 w-4 transition group-hover:translate-x-1' />
        </div>
      </div>
    </button>
  );
}
