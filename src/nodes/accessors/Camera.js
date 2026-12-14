import { uniform } from '../core/UniformNode.js';
import { renderGroup, sharedUniformGroup } from '../core/UniformGroupNode.js';
import { Matrix3 } from '../../math/Matrix3.js';
import { Matrix4 } from '../../math/Matrix4.js';
import { Vector3 } from '../../math/Vector3.js';
import { Fn, mat3, uint, vec4 } from '../tsl/TSLBase.js';
import { buffer } from './BufferNode.js';
import { uniformArray } from './UniformArrayNode.js';
import { builtin } from './BuiltinNode.js';
import { screenSize } from '../display/ScreenNode.js';

// Cache single-camera uniforms globally. Array uniforms are cached per renderer and
// camera count so cameras with different array sizes cannot overwrite each other's
// buffers, while builders with matching counts still share them.

const _cameraArrays = /*@__PURE__*/ new WeakMap();

const _xrLateViewUniforms = /*@__PURE__*/ ( () => {

	const uniforms = buffer( new Float32Array( 128 ), 'mat4', 8 ).setName( 'xrLateViewUniforms' ).setGroup( renderGroup );
	uniforms.isXRLateViewUniforms = true;
	return uniforms;

} )();

function xrLateViewMatrix( offset ) {

	// Each eye has view, projection, inverse view, and inverse projection.
	return _xrLateViewUniforms.element( uint( builtin( 'gl_ViewID_OVR' ) ).mul( 4 ).add( offset ) );

}

const xrWorldFromReference = /*@__PURE__*/ uniform( new Matrix4() ).setGroup( renderGroup )
	.onRenderUpdate( ( { camera }, self ) => camera._xrCameraParent ?
		self.value.copy( camera._xrCameraParent.matrixWorld ) : self.value.identity() );
const xrReferenceFromWorld = /*@__PURE__*/ uniform( new Matrix4() ).setGroup( renderGroup )
	.onRenderUpdate( ( { camera }, self ) => camera._xrCameraParent ?
		self.value.copy( camera._xrCameraParent.matrixWorld ).invert() : self.value.identity() );
const xrNormalFromWorld = /*@__PURE__*/ uniform( new Matrix3() ).setGroup( renderGroup )
	.onRenderUpdate( ( { camera }, self ) => camera._xrCameraParent ?
		self.value.setFromMatrix4( camera._xrCameraParent.matrixWorld ).transpose() : self.value.identity() );

function getCameraArray( renderer, camera, name, create ) {

	let arrays = _cameraArrays.get( renderer );

	if ( arrays === undefined ) {

		arrays = new Map();
		_cameraArrays.set( renderer, arrays );

	}

	const key = name + ':' + camera.cameras.length;

	let array = arrays.get( key );

	if ( array === undefined ) {

		array = create( camera );
		arrays.set( key, array );

	}

	return array;

}

let _cameraProjectionMatrixBase = null;

let _cameraProjectionMatrixInverseBase = null;

let _cameraViewMatrixBase = null;

let _cameraWorldMatrixBase = null;

let _cameraNormalMatrixBase = null;

let _cameraPositionBase = null;

let _cameraViewportBase = null;

/**
 * TSL object that represents the current `index` value of the camera if used ArrayCamera.
 *
 * @tsl
 * @type {UniformNode<uint>}
 */
export const cameraIndex = /*@__PURE__*/ uniform( 0, 'uint' ).setName( 'u_cameraIndex' ).setGroup( sharedUniformGroup( 'cameraIndex' ) ).toVarying( 'v_cameraIndex' );

/**
 * TSL object that represents the `near` value of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<float>}
 */
export const cameraNear = /*@__PURE__*/ uniform( 'float' ).setName( 'cameraNear' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.near );

/**
 * TSL object that represents the `far` value of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<float>}
 */
export const cameraFar = /*@__PURE__*/ uniform( 'float' ).setName( 'cameraFar' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.far );

/**
 * TSL object that represents the projection matrix of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<mat4>}
 */
export const cameraProjectionMatrix = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) return xrLateViewMatrix( 1 );

	let cameraProjectionMatrix;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraProjectionMatrices', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.projectionMatrix );

			return uniformArray( values ).setGroup( renderGroup ).setName( 'cameraProjectionMatrices' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].projectionMatrix;

				}

			} );

		} );

		cameraProjectionMatrix = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraProjectionMatrixBase === null ) {

			_cameraProjectionMatrixBase = uniform( camera.projectionMatrix ).setName( 'cameraProjectionMatrix' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.projectionMatrix );

		}

		cameraProjectionMatrix = _cameraProjectionMatrixBase;

	}

	return cameraProjectionMatrix;

} ).once() )();

/**
 * TSL object that represents the inverse projection matrix of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<mat4>}
 */
export const cameraProjectionMatrixInverse = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) return xrLateViewMatrix( 3 );

	let cameraProjectionMatrixInverse;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraProjectionMatricesInverse', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.projectionMatrixInverse );

			return uniformArray( values ).setGroup( renderGroup ).setName( 'cameraProjectionMatricesInverse' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].projectionMatrixInverse;

				}

			} );

		} );

		cameraProjectionMatrixInverse = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraProjectionMatrixInverseBase === null ) {

			_cameraProjectionMatrixInverseBase = uniform( camera.projectionMatrixInverse ).setName( 'cameraProjectionMatrixInverse' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.projectionMatrixInverse );

		}

		cameraProjectionMatrixInverse = _cameraProjectionMatrixInverseBase;

	}

	return cameraProjectionMatrixInverse;

} ).once() )();

/**
 * TSL object that represents the view matrix of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<mat4>}
 */
export const cameraViewMatrix = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) {

		const view = xrLateViewMatrix( 0 );
		return camera._xrCameraParent ? view.mul( xrReferenceFromWorld ) : view;

	}

	let cameraViewMatrix;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraViewMatrices', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.matrixWorldInverse );

			return uniformArray( values ).setGroup( renderGroup ).setName( 'cameraViewMatrices' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].matrixWorldInverse;

				}

			} );

		} );

		cameraViewMatrix = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraViewMatrixBase === null ) {

			_cameraViewMatrixBase = uniform( camera.matrixWorldInverse ).setName( 'cameraViewMatrix' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.matrixWorldInverse );

		}

		cameraViewMatrix = _cameraViewMatrixBase;

	}

	return cameraViewMatrix;

} ).once() )();

/**
 * TSL object that represents the world matrix of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<mat4>}
 */
export const cameraWorldMatrix = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) {

		const inverseView = xrLateViewMatrix( 2 );
		return camera._xrCameraParent ? xrWorldFromReference.mul( inverseView ) : inverseView;

	}

	let cameraWorldMatrix;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraWorldMatrices', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.matrixWorld );

			return uniformArray( values ).setGroup( renderGroup ).setName( 'cameraWorldMatrices' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].matrixWorld;

				}

			} );

		} );

		cameraWorldMatrix = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraWorldMatrixBase === null ) {

			_cameraWorldMatrixBase = uniform( camera.matrixWorld ).setName( 'cameraWorldMatrix' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.matrixWorld );

		}

		cameraWorldMatrix = _cameraWorldMatrixBase;

	}

	return cameraWorldMatrix;

} ).once() )();

/**
 * TSL object that represents the normal matrix of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<mat3>}
 */
export const cameraNormalMatrix = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) {

		const normal = mat3( xrLateViewMatrix( 0 ) );
		return camera._xrCameraParent ? normal.mul( xrNormalFromWorld ) : normal;

	}

	let cameraNormalMatrix;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraNormalMatrices', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.normalMatrix );

			return uniformArray( values ).setGroup( renderGroup ).setName( 'cameraNormalMatrices' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].normalMatrix;

				}

			} );

		} );

		cameraNormalMatrix = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraNormalMatrixBase === null ) {

			_cameraNormalMatrixBase = uniform( camera.normalMatrix ).setName( 'cameraNormalMatrix' ).setGroup( renderGroup ).onRenderUpdate( ( { camera } ) => camera.normalMatrix );

		}

		cameraNormalMatrix = _cameraNormalMatrixBase;

	}

	return cameraNormalMatrix;

} ).once() )();

/**
 * TSL object that represents the position in world space of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<vec3>}
 */
export const cameraPosition = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview, xrLateLatching } ) => {

	if ( xrLateLatching === true ) return cameraWorldMatrix.mul( vec4( 0, 0, 0, 1 ) ).xyz;

	let cameraPosition;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraPositions', ( camera ) => {

			const positions = [];

			for ( let i = 0, l = camera.cameras.length; i < l; i ++ ) {

				positions.push( new Vector3() );

			}

			return uniformArray( positions ).setGroup( renderGroup ).setName( 'cameraPositions' ).onRenderUpdate( ( { camera }, self ) => {

				const subCameras = camera.cameras;
				const array = self.array;

				for ( let i = 0, l = subCameras.length; i < l; i ++ ) {

					array[ i ].setFromMatrixPosition( subCameras[ i ].matrixWorld );

				}

			} );

		} );

		cameraPosition = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraPositionBase === null ) {

			_cameraPositionBase = uniform( new Vector3() ).setName( 'cameraPosition' ).setGroup( renderGroup ).onRenderUpdate( ( { camera }, self ) => self.value.setFromMatrixPosition( camera.matrixWorld ) );

		}

		cameraPosition = _cameraPositionBase;

	}

	return cameraPosition;

} ).once() )();


/**
 * TSL object that represents the viewport of the camera used for the current render.
 *
 * @tsl
 * @type {UniformNode<vec4>}
 */
export const cameraViewport = /*@__PURE__*/ ( Fn( ( { camera, renderer, multiview } ) => {

	let cameraViewport;

	if ( camera.isArrayCamera && camera.cameras.length > 0 ) {

		const cameraArray = getCameraArray( renderer, camera, 'cameraViewports', ( camera ) => {

			const values = camera.cameras.map( ( subCamera ) => subCamera.viewport );

			return uniformArray( values, 'vec4' ).setGroup( renderGroup ).setName( 'cameraViewports' ).onRenderUpdate( ( { camera }, self ) => {

				for ( let i = 0; i < camera.cameras.length; i ++ ) {

					self.array[ i ] = camera.cameras[ i ].viewport;

				}

			} );

		} );

		cameraViewport = cameraArray.element( camera.isMultiViewCamera && multiview === true ? builtin( 'gl_ViewID_OVR' ) : cameraIndex );

	} else {

		if ( _cameraViewportBase === null ) {

			// Fallback for single camera
			_cameraViewportBase = vec4( 0, 0, screenSize.x, screenSize.y ).toConst( 'cameraViewport' );

		}

		cameraViewport = _cameraViewportBase;

	}

	return cameraViewport;

} ).once() )();
