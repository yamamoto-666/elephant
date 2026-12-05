
import Image from 'next/image';
import Link from 'next/link';

export default function Hero() {
  return (
    <section className='w-full bg-[#1D328C]'>
      <div className='relative aspect-video w-full lg:aspect-auto lg:h-[560px]'>
        <Image
          src='/images/hero-image.png'
          alt='Elephant Hero'
          fill
          sizes='100vw'
          priority
          className='object-contain lg:object-cover object-center'
        />

        {/* Start Learning button */}
        <Link
          href='/courses'
          className='absolute left-[7%] top-[74%] z-10 inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#7950F2] to-[#9580FF] px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all duration-200 hover:-translate-y-1 hover:brightness-110 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:gap-4 sm:px-8 sm:py-3 sm:text-lg lg:px-10 lg:py-4 lg:text-2xl'
        >
          Start Learning

          <svg
            xmlns='http://www.w3.org/2000/svg'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth={2}
            strokeLinecap='round'
            strokeLinejoin='round'
            className='h-5 w-5 sm:h-6 sm:w-6 lg:h-7 lg:w-7'
            aria-hidden='true'
          >
            <path d='M5 12h14' />
            <path d='m12 5 7 7-7 7' />
          </svg>
        </Link>
      </div>
    </section>
  );
}
