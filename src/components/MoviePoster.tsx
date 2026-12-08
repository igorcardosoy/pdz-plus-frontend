import Image from 'next/image';
import { Film } from 'lucide-react';

interface MoviePosterProps {
  posterPath: string | null;
}

export default function MoviePoster({ posterPath }: MoviePosterProps) {
  return (
    <div
      className='relative m-2.5 aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-primary/30 via-base-200 to-secondary/20 ring-1 ring-inset ring-base-content/10 sm:w-24'
      aria-hidden='true'
    >
      {posterPath ? (
        <Image
          src={`https://image.tmdb.org/t/p/w342${posterPath}`}
          alt=''
          fill
          sizes='(max-width: 640px) 80px, 96px'
          className='object-cover transition-transform group-hover:scale-105'
        />
      ) : (
        <div className='flex h-full items-center justify-center'>
          <Film className='h-9 w-9 text-base-content/50 sm:h-11 sm:w-11' />
        </div>
      )}
    </div>
  );
}
