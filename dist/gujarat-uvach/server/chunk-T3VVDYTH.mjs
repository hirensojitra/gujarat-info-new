import './polyfills.server.mjs';
import{m as s,o as i}from"./chunk-2325MUPR.mjs";import{B as a,ka as n,pa as l}from"./chunk-JKKGY7PL.mjs";import{a as o}from"./chunk-R3TAX4SW.mjs";var d=i`
  query getOrganizations($is_active: Boolean) {
    getOrganizations(is_active: $is_active) {
      id
      name
      type
      is_active
      district_id
      taluka_id
      village_id
      city_id
      is_deleted
      district { id name gu_name }
      taluka { id name gu_name }
      village { id name gu_name }
      city { id name gu_name }
    }
  }
`,p=i`
  query getOrganizationsWithCandidates {
    getOrganizations(is_active: true) {
      id
      name
      type
      is_active
      district { name gu_name }
      taluka { name gu_name }
      city { name gu_name }
      candidates {
        id
        full_name
        electoral_roll_name
        seat_name
        img_front
        img_left
        img_right
        political_party { id name }
      }
    }
  }
`,_=i`
  mutation createOrganization($input: OrganizationInput!) {
    createOrganization(input: $input) {
      id
      name
    }
  }
`,m=i`
  mutation updateOrganization($input: UpdateOrganizationInput!) {
    updateOrganization(input: $input) {
      id
      name
    }
  }
`,g=i`
  mutation deleteOrganization($id: ID!) {
    deleteOrganization(id: $id)
  }
`,O=i`
  query getOrgPosterTemplates($organization_id: ID!) {
    getOrgPosterTemplates(organization_id: $organization_id) {
      id
      organization_id
      post_id
      role
      label
      sort_order
      is_active
      created_at
    }
  }
`,u=i`
  mutation addOrgPosterTemplate(
    $organization_id: ID!
    $post_id: String!
    $role: String!
    $label: String
    $sort_order: Int
  ) {
    addOrgPosterTemplate(
      organization_id: $organization_id
      post_id: $post_id
      role: $role
      label: $label
      sort_order: $sort_order
    ) {
      id post_id role label sort_order is_active
    }
  }
`,T=i`
  mutation removeOrgPosterTemplate($id: ID!) {
    removeOrgPosterTemplate(id: $id)
  }
`,c=i`
  mutation updateOrgPosterTemplate($id: ID!, $label: String, $sort_order: Int, $is_active: Boolean) {
    updateOrgPosterTemplate(id: $id, label: $label, sort_order: $sort_order, is_active: $is_active) {
      id
      label
      sort_order
      is_active
    }
  }
`;var z=(()=>{class r{constructor(t){this.apollo=t}getOrganizations(t){return this.apollo.watchQuery({query:d,variables:t!==void 0?{is_active:t}:{},fetchPolicy:"network-only"}).valueChanges.pipe(a(e=>e.data.getOrganizations))}getActiveOrganizationsWithCandidates(){return this.apollo.watchQuery({query:p,fetchPolicy:"network-only"}).valueChanges.pipe(a(t=>t.data.getOrganizations))}createOrganization(t){return this.apollo.mutate({mutation:_,variables:{input:t}}).pipe(a(e=>e.data.createOrganization))}updateOrganization(t){return this.apollo.mutate({mutation:m,variables:{input:t}}).pipe(a(e=>e.data.updateOrganization))}deleteOrganization(t){return this.apollo.mutate({mutation:g,variables:{id:t}}).pipe(a(e=>e.data.deleteOrganization))}getPosterTemplates(t){return this.apollo.query({query:O,variables:{organization_id:t},fetchPolicy:"network-only"}).pipe(a(e=>e.data.getOrgPosterTemplates))}addPosterTemplate(t){return this.apollo.mutate({mutation:u,variables:t}).pipe(a(e=>e.data.addOrgPosterTemplate))}removePosterTemplate(t){return this.apollo.mutate({mutation:T,variables:{id:t}}).pipe(a(e=>e.data.removeOrgPosterTemplate))}updatePosterTemplate(t,e){return this.apollo.mutate({mutation:c,variables:o({id:t},e)}).pipe(a(E=>E.data.updateOrgPosterTemplate))}static{this.\u0275fac=function(e){return new(e||r)(l(s))}}static{this.\u0275prov=n({token:r,factory:r.\u0275fac,providedIn:"root"})}}return r})();export{z as a};
