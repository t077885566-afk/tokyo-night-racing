"""AKARI glass house, shared by the exterior (build.py) and the cockpit (tools/cockpit/build.py)."""
#      base: x,y,z          edge: x,y,z           centre: y,z
C=[(.720,-1.170,.690, .710,-1.180,.698, -1.340,.628),
   (.755,-.780,.735, .680,-.840,.835, -.940,.800),
   (.765,-.360,.752, .600,-.420,.975, -.520,.968),
   (.765,.020,.765, .535,-.030,1.072, -.120,1.098),
   (.760,.420,.800, .510,.400,1.088, .360,1.126),
   (.748,.820,.845, .520,.860,1.048, .840,1.092),
   (.730,1.260,.860, .560,1.300,.956, 1.300,1.000),
   (.690,1.820,.780, .640,1.870,.784, 1.900,.796)]
# Scissor doors, also shared. y,z of the opening: up the front edge, along the roof rail, down behind the window and round the scoop
EDGE=[(-.640,.222),(-.690,.500),(-.700,.750),(-.500,.905),(-.300,.968),(-.030,1.034),(.200,1.050),(.375,1.048),(.440,.800),(.455,.665),(.300,.430),(.290,.222)]
# front upper corner of the door; s=1 is the left side
HINGE=lambda s:(s*.88,-.70,.74)
