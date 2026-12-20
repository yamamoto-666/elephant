import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Hero from '@/components/Hero';

const features = [
  { title: 'Fun Lessons', image: '/images/book.png', href: '/courses' },
  { title: 'Daily practice', image: '/images/dailypractice.png', href: null },
  { title: 'Track Progress', image: '/images/progress.png', href: '/progress' },
  { title: 'AI Conversation', image: '/images/aicanversation.png', href: null },
];

export default function Home() {
  return (
    <>
      <Header />
      <main className='min-h-screen bg-black text-white'>
        <Hero />
          <section
            id='feature'
            aria-label='学習機能'
            className='bg-white px-6 py-16'
          >
            <div className='mx-auto grid max-w-6xl grid-cols-2 gap-4 md:grid-cols-4 md:gap-6'>
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className='relative aspect-[5/4] min-w-0 w-full'
                >
                  {feature.href ? (
                    <Link
                      href={feature.href}
                      className='absolute inset-0 block rounded-2xl transition-all duration-300 hover:-translate-y-2 hover:scale-[1.03] hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500'
                    >
                      <Image
                        src={feature.image}
                        alt={feature.title}
                        fill
                        sizes='(min-width: 1200px) 270px, (min-width: 768px) 25vw, 50vw'
                        className='object-contain'
                      />
                    </Link>
                  ) : (
                    <div className='absolute inset-0 cursor-not-allowed'>
                      <Image
                        src={feature.image}
                        alt={feature.title}
                        fill
                        sizes='(min-width: 1200px) 270px, (min-width: 768px) 25vw, 50vw'
                        className='object-contain'
                      />

                      <span className='absolute right-2 top-2 z-10 rounded-full bg-violet-100 px-2 py-1 text-[10px] font-semibold text-violet-700 sm:text-xs'>
                        Coming Soon
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </main>
      </>
    );
  }
