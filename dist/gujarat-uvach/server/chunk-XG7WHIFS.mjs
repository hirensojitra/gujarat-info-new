import './polyfills.server.mjs';
import{m as r,o as t}from"./chunk-RAMGCUWG.mjs";import{B as e,ka as l,pa as o}from"./chunk-IWAIEPJG.mjs";var m=t`
  query getPoliticalParties {
    getPoliticalParties {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,s=t`
  mutation createPoliticalParty($name: String!, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    createPoliticalParty(name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,u=t`
  mutation updatePoliticalParty($id: ID!, $name: String, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    updatePoliticalParty(id: $id, name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`,c=t`
  mutation deletePoliticalParty($id: ID!) {
    deletePoliticalParty(id: $id)
  }
`,g=t`
  query getCandidates($organization_id: ID) {
    getCandidates(organization_id: $organization_id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      party_id
      seat_name
      organization_id
      img_front
      img_left
      img_right
      image_sets {
        img_front
        img_left
        img_right
      }
      is_active
      evm_index
      political_party {
        id
        name
        symbol_url
      }
      organization {
        id
        name
        type
        district { id name gu_name }
        taluka { id name gu_name }
        village { id name gu_name }
        city { id name gu_name }
      }
    }
  }
`,p=t`
  query getCandidate($id: ID!) {
    getCandidate(id: $id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      seat_name
      img_front
      img_left
      img_right
      is_active
      evm_index
      political_party { id name symbol_url }
      organization { 
        id name type 
        district { id name gu_name }
        taluka { id name gu_name }
        village { id name gu_name }
        city { id name gu_name }
      }
      image_sets {
        id
        candidate_id
        org_image_set_id
        img_front
        img_left
        img_right
        org_image_set {
          id set_index label max_file_size_kb aspect_ratio allowed_formats
        }
      }
    }
  }
`,$=t`
  mutation uploadCandidateImage($candidate_id: ID!, $angle: String!, $image: Upload!) {
    uploadCandidateImage(candidate_id: $candidate_id, angle: $angle, image: $image) {
      id
      img_front
      img_left
      img_right
    }
  }
`,y=t`
  mutation createCandidate(
    $full_name: String!
    $electoral_roll_name: String
    $mobile_number: String!
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $is_active: Boolean
    $evm_index: Int
  ) {
    createCandidate(
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`,b=t`
  mutation updateCandidate(
    $id: ID!
    $full_name: String
    $electoral_roll_name: String
    $mobile_number: String
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $is_active: Boolean
    $evm_index: Int
  ) {
    updateCandidate(
      id: $id
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`,f=t`
  mutation deleteCandidate($id: ID!) {
    deleteCandidate(id: $id)
  }
`,D=(()=>{class n{constructor(a){this.apollo=a}getParties(){return this.apollo.query({query:m,fetchPolicy:"network-only"}).pipe(e(a=>a.data.getPoliticalParties))}createParty(a){return this.apollo.mutate({mutation:s,variables:a}).pipe(e(i=>i.data.createPoliticalParty))}updateParty(a){return this.apollo.mutate({mutation:u,variables:a}).pipe(e(i=>i.data.updatePoliticalParty))}deleteParty(a){return this.apollo.mutate({mutation:c,variables:{id:a}}).pipe(e(i=>i.data.deletePoliticalParty))}getCandidates(a){return this.apollo.query({query:g,variables:{organization_id:a},fetchPolicy:"network-only"}).pipe(e(i=>i.data.getCandidates))}getCandidateById(a){return this.apollo.query({query:p,variables:{id:a},fetchPolicy:"network-only"}).pipe(e(i=>i.data.getCandidate))}createCandidate(a){return this.apollo.mutate({mutation:y,variables:a}).pipe(e(i=>i.data.createCandidate))}updateCandidate(a){return this.apollo.mutate({mutation:b,variables:a}).pipe(e(i=>i.data.updateCandidate))}deleteCandidate(a){return this.apollo.mutate({mutation:f,variables:{id:a}}).pipe(e(i=>i.data.deleteCandidate))}uploadCandidateImage(a,i,d){return this.apollo.mutate({mutation:$,variables:{candidate_id:a,angle:i,image:d},context:{useMultipart:!0}}).pipe(e(_=>_.data.uploadCandidateImage))}static{this.\u0275fac=function(i){return new(i||n)(o(r))}}static{this.\u0275prov=l({token:n,factory:n.\u0275fac,providedIn:"root"})}}return n})();export{D as a};
