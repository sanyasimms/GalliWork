import json, urllib.request, uuid
B="http://127.0.0.1:8000/api/v1"
def call(m,p,b=None,t=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b).encode() if b is not None else None,
        headers={"Content-Type":"application/json",**({"Authorization":f"Bearer {t}"} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status,json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b"{}")

# login existing test accounts
_,l=call("POST","/auth/login",{"identifier":"+917777700001","password":"custpass1"}); CT=l["access_token"]
_,l=call("POST","/auth/login",{"identifier":"+919888800001","password":"workerpass1"}); WT=l["access_token"]
_,l=call("POST","/auth/login",{"identifier":"+919000000001","password":"Admin@123"}); AT=l["access_token"]

# worker services + a location for checkout
_,svc=call("GET","/workers/profile/me/services",t=WT)
wsid=svc[0]["id"]
_,locs=call("GET","/workers/profile/me/locations",t=WT)
# customer address
_,addrs=call("GET","/addresses",t=CT)
aid=addrs[0]["id"] if addrs else None
if not aid:
    _,a=call("POST","/addresses",{"label":"Home","house_flat_room":"1","building":"B","street":"St","locality":"L","city":"C","state":"S","pincode":"110001","is_default":True},CT); aid=a["id"]

# add to cart + checkout
_,cart=call("GET","/cart",t=CT)
existing=[i for i in cart.get("items",[]) if i.get("worker_service_id")==wsid]
if not existing: call("POST","/cart/items",{"worker_service_id":wsid,"quantity":1},CT)
_,cart=call("GET","/cart",t=CT)
ids=[i["id"] for i in cart["items"]]
_,order=call("POST","/bookings/checkout",{"cart_item_ids":ids,"address_id":aid,"payment_method":"cash","booking_type":"instant","idempotency_key":"e2e-"+uuid.uuid4().hex[:8]},CT)
b=order["bookings"][0]
print("1 checkout:",order["order_number"],b["booking_number"],b["status"])

# worker sees + accepts
_,wb=call("GET","/bookings",t=WT)
mine=[x for x in wb if x["id"]==b["id"]][0]
print("2 worker sees booking:",mine["booking_number"],mine["status"])
s,r=call("PATCH",f"/bookings/{b['id']}/accept",t=WT); print("3 accept:",s,r.get("status"))

# chat both ways (find conversation)
_,convs=call("GET","/conversations",t=CT)
conv=[c for c in convs if c["booking_id"]==b["id"]][0]
s,r=call("POST",f"/conversations/{conv['id']}/messages",{"content":"Hi, on my way"},WT); print("4 worker msg:",s)
s,r=call("GET",f"/conversations/{conv['id']}/messages",t=CT); print("5 customer reads:",s,len(r["items"]),"msgs, last:",r["items"][-1]["content"][:20])
s,r=call("POST",f"/conversations/{conv['id']}/messages",{"content":"Thanks!"},CT); print("6 customer reply:",s)
_,un=call("GET","/conversations/unread-count",t=WT); print("7 worker unread:",un)

# review before complete -> should 409
s,r=call("POST","/reviews",{"booking_id":b["id"],"rating":5},CT); print("8 review pre-complete:",s,r.get("detail"))
# worker completes
s,r=call("PATCH",f"/bookings/{b['id']}/complete",t=WT); print("9 complete:",s,r.get("status"))
# payment received
s,r=call("PATCH",f"/bookings/{b['id']}/payment",t=WT); print("10 payment:",s,r.get("payment_status"))
# customer cannot mark payment
s2,r2=call("PATCH",f"/bookings/{b['id']}/payment",t=CT); print("11 customer payment attempt:",s2)
# review now
s,r=call("POST","/reviews",{"booking_id":b["id"],"rating":4,"comment":"Good"},CT); print("12 review:",s,r.get("rating"))
# worker profile rating
_,prof=call("GET","/workers/profile/me",t=WT)
print("13 worker rating:",prof["average_rating"],prof["total_reviews"])
# terminal chat blocked
s,r=call("POST",f"/conversations/{conv['id']}/messages",{"content":"late"},CT); print("14 msg on completed:",s)
# admin stats
_,st=call("GET","/admin/stats",t=AT); print("15 stats:",st["total_bookings"],"bookings,",st["bookings_by_status"])
