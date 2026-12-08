'use client';

import type { MovieResultGroup } from '@/services/MovieGrouping';
import type { Movie } from '@/services/MovieService';
import { decodeHtmlEntities, getStreamMetadata, getStreamResolution } from '@/services/StreamMetadata';
import { ArrowUpRight, HardDrive, Magnet, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

interface MovieLinksDialogProps {
  group: MovieResultGroup;
  onClose: () => void;
  onDownload: (movie: Movie) => void;
}

function formatSize(size: number): string {
  if (size < 1024 ** 3) {
    return `${(size / 1024 ** 2).toFixed(0)} MB`;
  }

  return `${(size / 1024 ** 3).toFixed(2)} GB`;
}

function formatPublishedDate(value: string): string | undefined {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;

  return date.toLocaleDateString('pt-BR');
}

export default function MovieLinksDialog({ group, onClose, onDownload }: MovieLinksDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [sortByQuality, setSortByQuality] = useState(true);
  const year = group.results.map(result => getStreamMetadata(result.Title).year).find(Boolean);
  const showYear = year && !group.title.includes(year);
  const orderedResults = useMemo(() => {
    if (!sortByQuality) return group.results;

    return [...group.results].sort((a, b) => {
      const qualityDifference = getStreamResolution(b.Title).rank - getStreamResolution(a.Title).rank;
      return qualityDifference || (b.Seeders || 0) - (a.Seeders || 0);
    });
  }, [group.results, sortByQuality]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();
    dialog.addEventListener('close', onClose);

    return () => dialog.removeEventListener('close', onClose);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className='modal modal-bottom sm:modal-middle'
      aria-labelledby='movie-links-title'
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className='modal-box max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-2xl rounded-b-none p-0 sm:max-h-[85vh] sm:w-[calc(100%-2rem)] sm:rounded-box'>
        <header className='sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-base-300 bg-base-200 p-4 sm:gap-4 sm:p-5'>
          <div className='min-w-0'>
            <h2 id='movie-links-title' className='break-words text-lg font-bold sm:text-xl'>
              {group.title}
            </h2>
            <p className='mt-1 text-sm text-base-content/70'>
              {showYear && `(${year}) · `}
              {group.results.length} {group.results.length === 1 ? 'opção encontrada' : 'opções encontradas'}
            </p>
          </div>
          <button type='button' className='btn btn-ghost btn-square min-h-11 min-w-11 shrink-0' onClick={onClose} aria-label='Fechar'>
            <X className='h-5 w-5' />
          </button>
        </header>

        <div className='flex flex-col gap-2 px-4 pt-4 sm:flex-row sm:items-center sm:justify-end sm:px-5'>
          <label htmlFor='stream-sort-order' className='text-sm text-base-content/70'>
            Ordenar links:
          </label>
          <select
            id='stream-sort-order'
            className='select select-bordered min-h-11 w-full sm:w-auto'
            value={sortByQuality ? 'quality' : 'default'}
            onChange={event => setSortByQuality(event.target.value === 'quality')}
          >
            <option value='default'>Padrão</option>
            <option value='quality'>Qualidade (maior primeiro)</option>
          </select>
        </div>

        <div className='space-y-3 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5'>
          {orderedResults.map((result, index) => {
            const link = result.MagnetUri || result.Link;
            const metadata = getStreamMetadata(result.Title);
            const providers = result.Providers?.length ? result.Providers : result.Tracker ? [result.Tracker] : [];
            const publishedDate = result.PublishDate ? formatPublishedDate(result.PublishDate) : undefined;
            const linkType = result.MagnetUri ? '⚠️ P2P' : '🔗 Link';

            return (
              <article
                key={`${result.TrackerId}-${result.Title}-${index}`}
                className='rounded-box border border-base-300 bg-base-200 p-3 sm:p-5'
              >
                <div className='flex flex-wrap items-center gap-2'>
                  <span className={`badge ${metadata.resolution.rank >= 3 ? 'badge-primary' : 'badge-warning'} font-semibold`}>
                    {metadata.resolution.label}
                  </span>
                  {metadata.year && <span className='badge badge-ghost'>({metadata.year})</span>}
                  {metadata.season && <span className='badge badge-ghost'>🍂 {metadata.season}</span>}
                  {metadata.episodes.length > 0 && (
                    <span className='badge badge-ghost'>🎞️ {metadata.episodes.join(' / ')}</span>
                  )}
                  {metadata.source && <span className='badge badge-outline'>📡 {metadata.source}</span>}
                </div>

                <h3 className='mt-3 break-words font-semibold leading-relaxed'>
                  🎬 {decodeHtmlEntities(result.Title)}
                </h3>

                {(metadata.visualTags.length > 0 || metadata.encode || metadata.edition) && (
                  <div className='mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-base-content/75'>
                    {metadata.visualTags.length > 0 && <span>📺 {metadata.visualTags.join(' | ')}</span>}
                    {metadata.encode && <span>🎞️ {metadata.encode}</span>}
                    {metadata.edition && <span>🏆 {metadata.edition}</span>}
                  </div>
                )}

                {(metadata.audioTags.length > 0 || metadata.audioChannels) && (
                  <div className='mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-base-content/75'>
                    {metadata.audioTags.length > 0 && <span>🎧 {metadata.audioTags.join(' | ')}</span>}
                    {metadata.audioChannels && <span>🔊 {metadata.audioChannels}</span>}
                  </div>
                )}

                {(metadata.languages.length > 0 || metadata.subtitles.length > 0) && (
                  <div className='mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-base-content/75'>
                    {metadata.languages.length > 0 && <span>🗣️ {metadata.languages.join(' / ')}</span>}
                    {metadata.subtitles.length > 0 && <span>📝 {metadata.subtitles.join(' / ')}</span>}
                  </div>
                )}

                <div className='mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-base-300 pt-3 text-xs text-base-content/70 sm:grid-cols-4 sm:gap-x-5 sm:text-sm'>
                  {typeof result.Size === 'number' && result.Size > 0 && (
                    <span className='inline-flex items-center gap-1.5'>
                      <HardDrive className='h-4 w-4' /> {formatSize(result.Size)}
                    </span>
                  )}
                  {typeof result.Seeders === 'number' && (
                    <span className='inline-flex items-center gap-1.5'>🌱 {result.Seeders} seeders</span>
                  )}
                  {typeof result.Peers === 'number' && (
                    <span className='inline-flex items-center gap-1.5'>
                      <Users className='h-4 w-4' /> {result.Peers} peers
                    </span>
                  )}
                  {publishedDate && <span>📅 {publishedDate}</span>}
                </div>

                {(providers.length > 0 || result.CategoryDesc) && (
                  <div className='mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-base-content/60'>
                    {providers.length > 0 && (
                      <span className='min-w-0 break-words' title={providers.join(', ')}>
                        📡 {providers.join(' | ')}
                      </span>
                    )}
                    {result.CategoryDesc && <span>🎭 {result.CategoryDesc}</span>}
                  </div>
                )}

                <div className='mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between'>
                  <span className='badge badge-ghost self-start'>{linkType}</span>
                  {link ? (
                    <a
                      href={link}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='btn btn-primary min-h-11 w-full sm:w-auto'
                      onClick={() => onDownload(result)}
                    >
                      {result.MagnetUri && <Magnet className='h-4 w-4' />}
                      {result.MagnetUri ? 'Abrir magnet' : 'Abrir link'}
                      <ArrowUpRight className='h-4 w-4' />
                    </a>
                  ) : (
                    <span className='text-sm text-base-content/50'>Link indisponível</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
      <form method='dialog' className='modal-backdrop'>
        <button aria-label='Fechar detalhes' onClick={onClose}>Fechar</button>
      </form>
    </dialog>
  );
}
