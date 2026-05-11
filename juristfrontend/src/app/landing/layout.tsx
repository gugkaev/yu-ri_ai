"use client";
import Header from "@/components/layout/landing/header/Header";
import Image from "next/image";
import Footer from "@/components/layout/landing/footer/Footer";
import { useEffect } from "react";

export default function LandingLayout({
    children,
}: {
    children: React.ReactNode;
}) {

    return (
        <div className="relative bg-black">
            {/* Absolute images */}
            <div className="absolute top-0 right-0 z-0 pointer-events-none">
                <Image 
                    src="/landingImages/Lawyer Image.svg" 
                    width={908} 
                    height={424} 
                    alt="" 
                    priority
                    className="w-75 h-auto sm:w-102 md:w-[550px] lg:w-[700px] xl:w-[908px]"
                />
            </div>

            <div className="absolute top-[45vw] md:top-[30vw] left-0 z-0 pointer-events-none">
                <Image 
                    src="/landingImages/Ellipse.svg" 
                    width={156} 
                    height={156} 
                    alt=""
                    className="w-16 h-auto sm:w-20 md:w-24 lg:w-32 xl:w-[156px]"
                />
            </div>

            <div className="absolute top-[68vw] md:top-[50vw] right-0 z-0 pointer-events-none">
                <Image 
                    src="/landingImages/scales.svg" 
                    width={369} 
                    height={403} 
                    alt=""
                    className="h-auto w-42 md:w-53 lg:w-80 xl:w-[420px]"
                />
            </div>

            <div className="relative z-10 flex flex-col min-h-screen text-white px-4 sm:px-6 md:px-8 lg:px-[5.2vw] pt-4 sm:pt-6 md:pt-8 lg:pt-[2.5vw]">
                <Header />

                <main className="pb-6 sm:pb-10 md:pb-14 lg:pb-[8vw]">
                    {children}
                </main>

                <Footer/>
            </div>
        </div>

    );
}
