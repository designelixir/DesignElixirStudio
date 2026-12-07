import Scene from './Components/Scene'
import StarsIntro from './Components/Scene/0-StarsIntro'
import Wall from './Components/Scene/1-Wall'

function App() {
  return (
    <>
      <div className="scene-wrapper">
        <Scene />
      </div>

      <div className="overlay-layer" id="mountains">
        <Wall></Wall>
      </div>
      <StarsIntro></StarsIntro>

      <div id="scroll-debug" />
      <div id="wall-scale-debug" />
    </>
  )
}

export default App
