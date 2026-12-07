export default function Window(){
    return(
        <div className="flex-end-center flex-column">
            <div id="window" className='flex-start-center flex-column scene-container'>
                <div data-layer="3" id="window-cutout" className='flex-center-center no-flex-grow'></div>
            </div>
            <div id="trim-container" className="flex-end-center">
                <div className="flex-end-center trim"></div>
            </div>
            
        </div>
    )
}