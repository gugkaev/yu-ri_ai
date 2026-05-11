import Contacts from "@/components/landing/contacts/Contacts";
import GreetingClient from "@/components/landing/greeting/GreetingClient";

const LandingPage = () => {
    return (
        <div className="flex flex-col gap-[26vw] md:gap-[15vw]" style={{overflowY: 'hidden'}}>
            <div className='mt-[20vw] md:mt-[8vw]'>
                <GreetingClient />
            </div>
            <div className={'mb-[15vw] md:mb-[8vw]'}>
                <Contacts />
            </div>
        </div>
    )
}

export default LandingPage;