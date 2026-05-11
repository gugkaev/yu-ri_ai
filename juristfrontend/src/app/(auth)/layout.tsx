import Image from 'next/image';

export default function ChatLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <div className="relative h-screen overflow-hidden bg-black" >
            <div className="relative z-10 flex flex-col h-full">
                <Image
                    src='/authImages/Ellipse 1.svg'
                    alt='figure'
                    width={357}
                    height={357}
                    priority
                    style={{ height: 'auto' }}
                    className='absolute left-0 bottom-0 w-48 sm:w-64 md:w-80 lg:w-[357px]'
                />
                <Image
                    src='/authImages/Ellipse 2.svg'
                    alt='figure'
                    width={440}
                    height={440}
                    style={{ height: 'auto' }}
                    className='absolute bottom-0 left-[5vw] w-56 sm:w-72 md:w-96 lg:w-[440px]'
                />
                <Image
                    src='/authImages/Ellipse 3.svg'
                    alt='figure'
                    width={780}
                    height={780}
                    style={{ height: 'auto' }}
                    className='absolute top-0 right-[8vw] w-96 sm:w-[500px] md:w-[600px] lg:w-[780px]'
                />

                <main className="flex-grow relative z-20">
                    {children}
                </main>

            </div>
        </div>
    );
}
