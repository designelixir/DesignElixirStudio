import Scene from './Components/Scene'
import NeonSign from './Components/NeonSign'

import StarsIntro from './Components/Scene/0-StarsIntro'
import Logo from './Components/Scene/0-Logo'

function App2() {
  return (
    <>
      <div className="scene-wrapper">
        <Scene />
      </div>

      <div data-layer="1" className='overlay-layer flex-center-center' id="mountains" style={{border: '2px solid red'}}>
        
      </div>

      <div id="scroll-debug" />
      <div id="wall-scale-debug" />
    </>
  )
}

export default App2
