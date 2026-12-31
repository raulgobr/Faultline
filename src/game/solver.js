// The solver's own wrapper looks for soft bodies after every step and every
// removal by asking about each body and collider in the world. That made a
// megabyte of garbage per tick here and cost more than a quiet step itself.
// This city has no soft bodies, so talk to the pipeline directly.
// `hooks` are there while the player drives a car, see wheel-hull.js.
export function stepWorld(scene,events,hooks){
  scene.physicsPipeline.step(scene.gravity,scene.integrationParameters,scene.islands,
    scene.broadPhase,scene.narrowPhase,scene.bodies,scene.colliders,scene.softBodies,
    scene.impulseJoints,scene.multibodyJoints,scene.ccdSolver,events,hooks)
}

// Joints are not used either. Forget the wrappers of the attached colliders,
// then remove the body with everything on it.
export function dropBody(scene,body){
  const {bodies,colliders}=scene,{handle}=body
  for(let i=bodies.raw.rbNumColliders(handle)-1;i>=0;i--)colliders.unmap(bodies.raw.rbCollider(handle,i))
  bodies.raw.remove(handle,scene.islands.raw,colliders.raw,scene.softBodies.raw,
    scene.impulseJoints.raw,scene.multibodyJoints.raw)
  bodies.map.delete(handle)
}
