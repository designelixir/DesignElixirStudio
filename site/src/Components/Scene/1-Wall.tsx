import Computer from "./2-Computer";
import Window from "./2-Window";

export default function Wall(){
    return(
        <>
        <div id="wall" className='scene-container'>
            
            <Window></Window>
            
            
        </div>


        <div id="office" className='flex-center-center scene-container'>
            <div id="layer2-bookshelf"></div>
            <Computer></Computer>
            <div id="layer2-poster-plant-backpack" className="flex-end-end">
                <img src="/scene/layer2-lamp.svg" id="layer2-lamp"></img>
                <img src="/objects/layer2-chair.svg" id="layer2-chair"></img>
            </div>
          </div>
        </>
    )
}